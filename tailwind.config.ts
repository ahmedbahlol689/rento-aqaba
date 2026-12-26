import type { Config } from "tailwindcss";
const config: Config = { content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#172a32", sea: "#087e8b", coral: "#f4775c", sand: "#f7f5ef" }, fontFamily: { sans: ["Noto Sans Arabic", "Arial", "sans-serif"] } } }, plugins: [] };
export default config;