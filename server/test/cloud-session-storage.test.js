const test = require('node:test');
const assert = require('node:assert/strict');

const cloudStorage = require('../src/services/cloud-storage.service');
const { runWithTenant } = require('../src/services/tenant-context');
const path = require('node:path');

test('o mesmo nome de anexo aponta para caminhos diferentes por empresa', () => {
  const mediaPath = company_id => runWithTenant({ company_id }, () => cloudStorage.readableLocalMediaPath('foto.jpg'));
  assert.equal(mediaPath('empresa-a'), path.join(cloudStorage.MEDIA_DIR, 'empresa-a', 'foto.jpg'));
  assert.equal(mediaPath('empresa-b'), path.join(cloudStorage.MEDIA_DIR, 'empresa-b', 'foto.jpg'));
});

test('snapshot criptografado só é restaurado com a chave e a conta corretas', () => {
  const { encryptSessionSnapshot, decryptSessionSnapshot } = cloudStorage._test;
  const snapshot = Buffer.from('credenciais de teste');
  const key = Buffer.alloc(32, 1);
  const encrypted = encryptSessionSnapshot(snapshot, 'conta-a', key);
  assert.deepEqual(decryptSessionSnapshot(encrypted, 'conta-a', key), snapshot);
  assert.throws(() => decryptSessionSnapshot(encrypted, 'conta-b', key));
  assert.throws(() => decryptSessionSnapshot(encrypted, 'conta-a', null));
  encrypted[encrypted.length - 1] ^= 1;
  assert.throws(() => decryptSessionSnapshot(encrypted, 'conta-a', key));
});

test('empacota e restaura todos os arquivos da sessão com verificação de integridade', () => {
  const source = [
    { name: 'creds.json', buffer: Buffer.from('{"registered":true}') },
    { name: 'pre-key-1.json', buffer: Buffer.from('{"key":1}') }
  ];
  const restored = cloudStorage._test.parseSessionSnapshot(cloudStorage._test.createSessionSnapshot(source));
  assert.deepEqual(restored.map(file => file.name), ['creds.json', 'pre-key-1.json']);
  assert.equal(restored[0].buffer.toString(), source[0].buffer.toString());
  assert.equal(restored[1].buffer.toString(), source[1].buffer.toString());
});

test('recusa pacote de sessão alterado ou corrompido', () => {
  const snapshot = cloudStorage._test.createSessionSnapshot([
    { name: 'creds.json', buffer: Buffer.from('{}') }
  ]);
  snapshot[Math.floor(snapshot.length / 2)] ^= 0xff;
  assert.throws(() => cloudStorage._test.parseSessionSnapshot(snapshot));
});
