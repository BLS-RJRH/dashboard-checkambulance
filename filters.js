import {MONTHS} from './config.js';
import {$,current} from './utils.js';
export function fillFilters(){MONTHS.forEach((m,i)=>$('month').add(new Option(m,i+1)));for(let y=current.year+1;y>=2000;y--)$('year').add(new Option(y+543,y+543));defaults()}
export function defaults(){$('month').value=current.month;$('year').value=current.year+543;$('car').value='all'}
export const filters=()=>({month:Number($('month').value),year:Number($('year').value)-543,car:$('car').value});

