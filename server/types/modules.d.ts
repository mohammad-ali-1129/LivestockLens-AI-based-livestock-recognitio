declare module 'json2csv' {
  export class Parser<T = Record<string, any>> {
    constructor(opts?: Record<string, any>);
    parse(data: T | T[]): string;
  }
}
