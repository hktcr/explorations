import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getEdition,unreadEdition} from './news-state.mjs';
const now=Date.parse('2026-12-09T05:10:00+01:00');
const latest={id:'EX-NYHET-20261209-MORGON-R1',title:'Morgonrapport',state:'published',path:'utgavor/ex-nyhet-20261209-morgon-r1/',publishedAt:'2026-12-09T05:05:00+01:00'};
const m=(changes={})=>({version:1,latest:{...latest,...changes}});
test('bara giltigt publicerat nummer',()=>assert.deepEqual(getEdition(m(),now),latest));
for (const [label,manifest] of Object.entries({empty:{version:1,latest:null},draft:m({state:'draft'}),badPath:m({path:'https://public.example/'}),newsLink:m({id:'EN-NYHET'}),future:m({publishedAt:'2026-12-09T06:00:00+01:00'}),badVersion:{version:2,latest},nodate:m({publishedAt:'2026-12-09T05:05:00'})})) test(label,()=>assert.equal(getEdition(manifest,now),null));
test('läst separat per exakt revision',()=>{assert.equal(unreadEdition(latest,latest.id),false);assert.equal(unreadEdition(latest,null),true);assert.equal(unreadEdition(latest,latest.id.replace('R1','R2')),true);assert.equal(unreadEdition(null,null),false);});
