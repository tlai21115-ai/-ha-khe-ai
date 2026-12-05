import { GET as exportModule } from "../../[module]/export/route";

export function GET(request: Request) {
  return exportModule(request, { params: Promise.resolve({ module: "households" }) });
}
