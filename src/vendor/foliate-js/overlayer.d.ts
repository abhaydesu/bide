type Draw = (rects: DOMRect[] | DOMRectList, options?: { color?: string; width?: number; radius?: number }) => SVGElement;

export class Overlayer {
  add(key: string, range: Range, draw: Draw, options?: object): void;
  remove(key: string): void;
  static highlight: Draw;
  static underline: Draw;
  static outline: Draw;
}
