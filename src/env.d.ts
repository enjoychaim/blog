/// <reference types="vite/client" />
declare module "virtual:collection" {
  const data: import("./lib/model").CollectionData;
  export default data;
}
