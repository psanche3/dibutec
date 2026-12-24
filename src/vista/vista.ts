import { EnablerToggleBar, ExclusiveToggleBar } from "./toggleButtons/ToggleBars.js";
import { ToggleButton } from "./toggleButtons/ToggleButton.js";

// Barras
export const toolBar = new ExclusiveToggleBar(document.getElementById("tool_bar")!);
export const snapBar = new EnablerToggleBar(document.getElementById("snap_bar")!);
export const editBar = new ExclusiveToggleBar(document.getElementById("edit_bar")!);

// Elementos para dibujar
export const workspace = <HTMLElement>document.querySelector("#workspace")!;
export const drawing = <SVGElement>document.querySelector("#drawing")!;
export const grid = <SVGGElement>document.querySelector("#grid")!;
export const draw = <SVGGElement>document.querySelector("#draw")!;

// Botones barra principal
export const nuevo = <HTMLButtonElement>document.querySelector("#nuevo")!;
export const abrir = <HTMLButtonElement>document.querySelector("#abrir")!;
export const guardar = <HTMLButtonElement>document.querySelector("#guardar")!;

export const deshacer = <HTMLButtonElement>document.querySelector("#deshacer")!;
export const rehacer = <HTMLButtonElement>document.querySelector("#rehacer")!;

export const invertir = <ToggleButton>document.querySelector("#invertir")!;
export const rejilla = <ToggleButton>document.querySelector("#rejilla")!;
export const grosor = <ToggleButton>document.querySelector("#grosor")!;

export const select = <HTMLButtonElement>document.querySelector("#select")!;
export const point = <HTMLButtonElement>document.querySelector("#point")!;
export const line = <HTMLButtonElement>document.querySelector("#line")!;
export const circle = <HTMLButtonElement>document.querySelector("#circle")!;
export const arc = <HTMLButtonElement>document.querySelector("#arc")!;

export const test = <HTMLButtonElement>document.querySelector("#test")!;
export const config = <HTMLButtonElement>document.querySelector("#config")!;
export const help = <HTMLButtonElement>document.querySelector("#help")!;

export const imanes = <ToggleButton>document.querySelector("#imanes")!;
export const virtual = <ToggleButton>document.querySelector("#virtual")!;

//
export const message = <HTMLButtonElement>document.querySelector("#message")!;
export const command = <HTMLButtonElement>document.querySelector("#command")!;
export const posicion = <HTMLButtonElement>document.querySelector("#posicion")!;
export const distancia = <HTMLButtonElement>document.querySelector("#distancia")!;
