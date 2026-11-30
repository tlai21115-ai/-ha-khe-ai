import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import { PrismaClient } from "@prisma/client";

if (process.env.DATABASE_URL !== "postgresql://test:test@localhost:5432/test") {
  throw new Error("Requires the disposable local CI database");
}
const db = new PrismaClient();
const origin = "http://127.0.0.1:3100";
const password = randomBytes(24).toString("hex");
const email = "professional-ci@example.invalid";

try {
  const user = await db.user.create({data:{email, passwordHash: await bcrypt.hash(password, 10), role:"VIEWER"}});
  const household = await db.household.create({data:{headName:"Hộ kiểm thử", phone:"001234", members:{create:{
    fullName:"Thành viên thử", relationship:"Con", birthDate:new Date("2001-06-04T00:00:00Z")
  }}}});
  const path = "/dashboard/households/export?format=xlsx";
  assert.equal((await fetch(origin + path, {redirect:"manual"})).status,401);
  const login = await (await fetch(origin + "/login")).text();
  const action = login.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(action, "Login form must expose its server action");
  const form = new FormData();
  form.set(action, ""); form.set("email", email); form.set("password", password);
  const response = await fetch(origin + "/login", {method:"POST", headers:{Origin:origin}, body:form, redirect:"manual"});
  assert.equal(response.status,303);
  assert.equal(new URL(response.headers.get("location"),origin).pathname,"/dashboard");
  const session = response.headers.getSetCookie().find(value => value.startsWith("hakhe_session="));
  assert.ok(session, "Login must issue a session");
  const headers = {cookie:session.split(";")[0]};
  const search = await fetch(origin + "/dashboard?q=4%2F6%2F2001",{headers,redirect:"manual"});
  assert.equal(search.status,200);
  assert.ok((await search.text()).includes("/dashboard/households/"+household.id));
  const parents = await db.household.create({data:{headName:"Hộ bố mẹ thử",members:{create:[
    {fullName:"Lại Thế"}, {fullName:"Đỗ Định"}
  ]}},include:{members:true}});
  const fatherId = parents.members.find(p => p.fullName === "Lại Thế").id;
  const motherId = parents.members.find(p => p.fullName === "Đỗ Định").id;
  await db.resident.create({data:{fullName:"Lại Hoa",householdId:household.id,fatherId,motherId}});
  const other = await db.household.create({data:{headName:"Hộ trùng tên",members:{create:[
    {fullName:"Lại Hoa",fatherId}, {fullName:"Lại Hoa",motherId}
  ]}}});
  const familyQuery = encodeURIComponent("tên Hoa – bố Thế – mẹ Định");
  const family = await fetch(origin + "/dashboard?q=" + familyQuery,{headers,redirect:"manual"});
  assert.equal(family.status,200);
  const results = await family.text();
  assert.ok(results.includes("/dashboard/households/" + household.id));
  assert.ok(!results.includes("/dashboard/households/" + other.id));
  assert.ok(!results.includes("/dashboard/households/" + parents.id));
  const download = await fetch(origin + path,{headers,redirect:"manual"});
  assert.equal(download.status,200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await download.arrayBuffer()));
  const sheet = workbook.worksheets[0];
  const householdRow = sheet.getRows(2, sheet.rowCount - 1).find(row => row.values.includes(household.headName));
  assert.ok(householdRow?.values.includes("001234"));
  assert.equal(await db.auditLog.count({where:{userId:user.id,action:"LOGIN"}}),1);
  const detailPath = "/dashboard/households/" + household.id;
  async function openHousehold(pathname) {
    const page = await fetch(origin + pathname, { headers, redirect: "manual" });
    assert.equal(page.status, 200);
    return page.text();
  }
  assert.ok(!(await openHousehold(detailPath)).includes('name="relationship"'));
  await db.user.update({ where: { id: user.id }, data: { role: "EDITOR" } });
  const detail = await openHousehold(detailPath);
  const memberForm = detail.match(/<form\b[^>]*>[\s\S]*?<\/form>/g)?.find(html => html.includes('name="relationship"'));
  assert.ok(memberForm, "Editor must see the member form");
  const entry = new FormData();
  for (const [input] of memberForm.matchAll(/<input\b[^>]*>/g)) {
    const name = input.match(/\bname="([^"]+)"/)?.[1];
    if (!name?.startsWith("$ACTION_")) continue;
    const value = input.match(/\bvalue="([^"]*)"/)?.[1] ?? "";
    entry.append(name, value.replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&amp;", "&"));
  }
  const memberName = "Nhân khẩu kiểm thử biểu mẫu";
  entry.set("fullName", memberName);
  entry.set("birthDate", "2000-02-29");
  entry.set("relationship", "Con");
  for (let submission = 0; submission < 2; submission++) {
    const saved = await fetch(origin + detailPath, {
      method: "POST", headers: { ...headers, Origin: origin }, body: entry, redirect: "manual",
    });
    assert.equal(saved.status, 303);
    assert.equal(new URL(saved.headers.get("location"), origin).pathname, detailPath);
  }
  const residents = await db.resident.findMany({ where: { fullName: memberName } });
  assert.equal(residents.length, 1);
  const [resident] = residents;
  assert.equal(resident.householdId, household.id);
  assert.equal(resident.birthDate.toISOString().slice(0, 10), "2000-02-29");
  assert.equal(resident.relationship, "Con");
  assert.equal(await db.auditLog.count({ where: { userId: user.id, entityId: resident.id, action: "CREATE" } }), 1);
  assert.ok((await openHousehold(detailPath)).includes(memberName));
  assert.ok(!(await openHousehold("/dashboard/households/" + other.id)).includes(memberName));
  console.log("Passed member form submission, duplicate retry, audit and household isolation.");
  await db.user.update({where:{id:user.id},data:{active:false}});
  assert.equal((await fetch(origin + path,{headers,redirect:"manual"})).status,401);
  console.log("Passed session, household lookup, Excel round trip, audit and session revocation.");
} finally {
  await db.$disconnect();
}
