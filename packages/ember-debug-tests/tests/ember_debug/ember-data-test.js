import { module, test } from 'qunit';
import { setupApplicationTest } from 'ember-qunit';
import EmberObject from '@ember/object';

import EmberDebugImport from 'ember-debug/main';
let EmberDebug;

class Adapter extends EmberObject {
  watchModelTypes() {}
}

module('Ember Debug - Data', function (hooks) {
  setupApplicationTest(hooks);

  hooks.before(async function () {
    EmberDebug = (await EmberDebugImport).default();
  });

  hooks.beforeEach(function () {
    this.owner.register('data-adapter:main', Adapter);
    EmberDebug.isTesting = true;
    EmberDebug.owner = this.owner;
    EmberDebug.start();
  });

  hooks.after(() => {
    EmberDebug.destroyContainer();
    EmberDebug.clear();
  });

  test('data adapter sends models, even if there are none or no respone from ember data', function (assert) {
    let called = false;
    EmberDebug.dataDebug.modelTypesAdded = () => {
      called = true;
    };
    EmberDebug.dataDebug.messages.getModelTypes.bind(EmberDebug.dataDebug)();
    assert.true(called);
  });

  function captureRecordsRemoved(...args) {
    const { dataDebug } = EmberDebug;
    const sent = [];
    dataDebug.sendMessage = (name, message) => sent.push({ name, message });

    dataDebug.recordsAdded([wrap(first), wrap(second)]);
    dataDebug.recordsRemoved(...args);
    delete dataDebug.sendMessage;

    const [added, removed] = sent;
    return { added: added.message.records, removed };
  }

  const first = EmberObject.create({ id: '1' });
  const second = EmberObject.create({ id: '2' });

  // Models reference themselves through their store.
  first.store = { records: [first, second] };
  second.store = first.store;

  function wrap(object) {
    return {
      object,
      columnValues: { id: object.id },
      searchKeywords: [object.id],
      filterValues: {},
      color: null,
    };
  }

  test('sends the ids of removed records, not the records (Ember 3.26+)', function (assert) {
    const { added, removed } = captureRecordsRemoved([wrap(second)]);

    assert.deepEqual(removed, {
      name: 'recordsRemoved',
      message: { objectIds: [added[1].objectId] },
    });
  });

  test('sends the index and count of removed records (before Ember 3.26)', function (assert) {
    const { removed } = captureRecordsRemoved(1, 1);

    assert.deepEqual(removed, {
      name: 'recordsRemoved',
      message: { index: 1, count: 1 },
    });
  });
});
