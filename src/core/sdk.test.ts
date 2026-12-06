import test from 'node:test';
import assert from 'node:assert/strict';
import { createExampleProject } from './examples';
import { resolveProjectAssets, validateParameterOverrides } from '../sdk';

test('SDK rebases all bundled art without rewriting inline/external assets or mutating caller', () => {
  const source = createExampleProject('sakura');
  source.layers.push({id:'external', name:'external', kind:'custom', src:'https://example.com/a.png',visible:true,locked:false,opacity:1,x:0,y:0,rotation:0,scale:1});
  const result = resolveProjectAssets(source, '/company/mio/');
  assert.match(result.assets.neutral, /^\/company\/mio\/characters\//);
  assert.match(result.assets.blinkHalf!, /^\/company\/mio\//);
  assert.match(result.layers[0].src!, /^\/company\/mio\//);
  assert.equal(result.layers.at(-1)!.src,'https://example.com/a.png');
  assert.match(source.assets.neutral,/^\/assets\//);
  assert.throws(()=>resolveProjectAssets(source,''));
});

test('public controller input rejects unsupported, non-finite and out-of-range parameters', () => {
  assert.deepEqual(validateParameterOverrides({eyeOpenLeft:0,angleX:10}),{eyeOpenLeft:0,angleX:10});
  for(const input of [{eyeOpenLeft:-1},{eyeOpenRight:Infinity},{angleX:NaN},{madeUp:1}]) assert.throws(()=>validateParameterOverrides(input),RangeError);
});
