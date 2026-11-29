import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
 return { id: "/", name: "HÀ KHÊ AI", short_name: "HÀ KHÊ AI", lang: "vi", start_url: "/", scope: "/", display: "standalone", background_color: "#ffffff", theme_color: "#166534", icons: [{src:"/hakhe-icon.svg",sizes:"any",type:"image/svg+xml",purpose:"any"}] };
}
