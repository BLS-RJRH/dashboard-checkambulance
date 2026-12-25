import {$} from './utils.js';
export function notice(msg,type=''){$('notice').className='status-line'+(type?' '+type:'');$('notice').textContent=msg}

