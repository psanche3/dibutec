type Point = {
	x: number;
	y: number;
}

type SPoint = Point;

type SLine = {
	p0: Point;
	p1: Point;
}

type SCircle = {
	c: Point;
	p: Point;
	r: number;
}

type SArc = {
	c: Point;
	p0: Point;
	p1: Point;
	r: number;
	a0: number;
	a1: number;
}

//type SShape = SPoint | SLine | SCircle | SArc;
type SShape = {
	tool: string;
	strong: boolean;
	points: Point[];
}