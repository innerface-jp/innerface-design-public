export declare const BUBBLES: readonly (readonly number[])[];
export declare const CELL: number;
export declare const ZOOM: number;
export declare const UPSCALE: number;
export declare function grainTile(): string;
export declare function rgbOf(hex: string): number[];
export declare function paint(img: ImageData, t: number, main: number[], light: number[], twoTone: boolean): void;
