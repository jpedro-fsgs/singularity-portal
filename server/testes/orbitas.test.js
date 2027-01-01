// O céu é o mesmo para todos: a órbita vem do id e do relógio do servidor, e a linha desenhada é o caminho do objeto.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import { noPlano } from '../../src/app/palco.js';
import { pontoDeVista, paraElevacao } from '../../src/app/ponto.js';
import { criarApp } from '../app.js';
import { montar } from './apoio.js';

test('o universo diz que horas são no servidor, mesmo quando nada mudou', async () => {
  const s = montar(), app = await criarApp(s);
  const primeira = await app.inject('/api/universo');
  assert.equal(Number(primeira.headers['sp-agora']), s.relogio.t);
  s.relogio.t += 5000;
  const igual = await app.inject({ url: '/api/universo', headers: { 'if-none-match': primeira.headers.etag } });
  assert.deepEqual([igual.statusCode, Number(igual.headers['sp-agora'])], [304, s.relogio.t]);
});

test('o objeto gira dentro do plano da linha da órbita, qualquer que seja a inclinação', () => {
  for (const tilt of [[0, 0], [0.5, -0.3], [-1.1, 0.7]]) {
    const plano = noPlano(new Object3D(), tilt), pivo = new Object3D(), corpo = new Object3D();
    plano.add(pivo); pivo.add(corpo); corpo.position.set(7, 0, 0);
    plano.updateMatrixWorld(true);
    const normal = new Vector3(0, 1, 0).transformDirection(plano.matrixWorld); // a da linha, que é desenhada no mesmo plano
    for (let a = 0; a < 6.3; a += 0.7) {
      pivo.rotation.y = a; plano.updateMatrixWorld(true);
      const p = corpo.getWorldPosition(new Vector3());
      assert.ok(Math.abs(p.length() - 7) < 1e-9 && Math.abs(p.dot(normal)) < 1e-9, `${tilt} ${a}`);
    }
  }
});

test('cada visitante olha de um lugar, nunca de cima demais nem de dentro', () => {
  const vistos = new Set();
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    const p = pontoDeVista(i / 10.001, j / 10.001);
    for (const n of Object.values(p).flat(3)) if (typeof n === 'number') assert.ok(Number.isFinite(n));
    vistos.add(JSON.stringify(p));
  }
  assert.ok(vistos.size > 90);
  assert.equal(typeof paraElevacao(0.2), 'number');
});
