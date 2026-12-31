declare module "*.css";
declare module "*.png" { const src: string; export default src; }
interface ImportMeta {
  glob(pattern: string, options?: { eager?: boolean; import?: string }): Record<string, unknown>;
}
