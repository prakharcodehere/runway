// Small stand-in for "csstype" (~1 MB), which React's types use only for HTML styles.
declare module "csstype" {
  export interface Properties<L = any, T = any> { [property: string]: any }
}
