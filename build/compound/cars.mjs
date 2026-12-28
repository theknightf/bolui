// Luxury cars, lofted from side and plan curves. Shapes follow well known classes of car; no maker's badge is used.
// The nose points to -x, metres, y up.
import { THREE } from './mats.mjs';
import { rbox, cyl, lathe } from '../kit.mjs';
import { O, subdivide } from './parts.mjs';
import {fleet} from '../../car-shapes.js';
export const {car,CARS}=fleet({THREE,rbox,cyl,lathe,O,subdivide});
