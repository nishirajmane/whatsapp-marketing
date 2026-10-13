import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTemplateComponents,
  extractPlaceholders,
  resolveVariable,
  TemplateParamError,
  type TemplateComponent,
} from './templateParams.js';

const contact = { name: 'Asha', phone: '919876543210', email: null, attributes: { city: 'Pune', visits: 3 } };

describe('extractPlaceholders', () => {
  it('returns unique names in order of first appearance', () => {
    assert.deepEqual(extractPlaceholders('Hi {{ first_name }}, {{2}} then {{1}} and {{2}} again'), ['first_name', '2', '1']);
    assert.deepEqual(extractPlaceholders(undefined), []);
  });
});

describe('resolveVariable', () => {
  it('resolves field, attribute and static sources', () => {
    assert.equal(resolveVariable({ source: 'field', key: 'name' }, contact), 'Asha');
    assert.equal(resolveVariable({ source: 'field', key: 'phone' }, contact), '919876543210');
    assert.equal(resolveVariable({ source: 'attribute', key: 'city' }, contact), 'Pune');
    assert.equal(resolveVariable({ source: 'attribute', key: 'visits' }, contact), '3');
    assert.equal(resolveVariable({ source: 'static', value: 'SALE' }, contact), 'SALE');
  });

  it('falls back to fallback, then to "-"', () => {
    assert.equal(resolveVariable({ source: 'field', key: 'email', fallback: 'n/a' }, contact), 'n/a');
    assert.equal(resolveVariable({ source: 'field', key: 'email' }, contact), '-');
    assert.equal(resolveVariable({ source: 'attribute', key: 'missing', fallback: 'x' }, contact), 'x');
    assert.equal(resolveVariable(undefined, contact), '-');
  });

  it('strips newlines and long space runs', () => {
    assert.equal(resolveVariable({ source: 'static', value: 'a\nb\t c      d' }, contact), 'a b c   d');
  });
});

describe('buildTemplateComponents', () => {
  const components: TemplateComponent[] = [
    { type: 'HEADER', format: 'IMAGE' },
    { type: 'BODY', text: 'Hi {{1}}, your code is {{2}}.' },
    { type: 'FOOTER', text: 'Reply STOP to opt out' },
    {
      type: 'BUTTONS',
      buttons: [
        { type: 'QUICK_REPLY', text: 'Yes' },
        { type: 'URL', text: 'Open', url: 'https://example.com/{{1}}' },
        { type: 'COPY_CODE', text: 'Copy', example: ['EXAMPLE1'] },
      ],
    },
  ];

  it('builds header media, body, url and copy_code components', () => {
    const built = buildTemplateComponents({
      components,
      parameterFormat: 'POSITIONAL',
      contact,
      mapping: {
        headerMedia: { type: 'image', url: 'https://cdn.example.com/a.png' },
        body: [
          { source: 'field', key: 'name', fallback: 'there' },
          { source: 'static', value: 'XYZ' },
        ],
        buttons: [
          { index: 1, source: 'attribute', key: 'city' },
          { index: 2, source: 'static', value: 'promo2026' },
        ],
      },
    });

    assert.deepEqual(built.components, [
      { type: 'header', parameters: [{ type: 'image', image: { link: 'https://cdn.example.com/a.png' } }] },
      { type: 'body', parameters: [{ type: 'text', text: 'Asha' }, { type: 'text', text: 'XYZ' }] },
      { type: 'button', sub_type: 'url', index: '1', parameters: [{ type: 'text', text: 'Pune' }] },
      { type: 'button', sub_type: 'copy_code', index: '2', parameters: [{ type: 'coupon_code', coupon_code: 'promo2026' }] },
    ]);
    assert.equal(built.renderedBody, 'Hi Asha, your code is XYZ.');
  });

  it('adds parameter_name for NAMED templates', () => {
    const built = buildTemplateComponents({
      components: [{ type: 'BODY', text: 'Hello {{first_name}}, from {{city}}' }],
      parameterFormat: 'NAMED',
      contact,
      mapping: {
        body: [
          { source: 'field', key: 'name' },
          { source: 'attribute', key: 'city' },
        ],
      },
    });
    assert.deepEqual(built.components, [
      {
        type: 'body',
        parameters: [
          { type: 'text', parameter_name: 'first_name', text: 'Asha' },
          { type: 'text', parameter_name: 'city', text: 'Pune' },
        ],
      },
    ]);
    assert.equal(built.renderedBody, 'Hello Asha, from Pune');
  });

  it('omits components for templates without variables', () => {
    const built = buildTemplateComponents({ components: [{ type: 'BODY', text: 'Plain text' }], contact });
    assert.deepEqual(built.components, []);
    assert.equal(built.renderedBody, 'Plain text');
  });

  it('throws a TemplateParamError for missing mappings or media', () => {
    assert.throws(
      () => buildTemplateComponents({ components: [{ type: 'BODY', text: '{{1}} {{2}}' }], contact, mapping: { body: [{ source: 'static', value: 'a' }] } }),
      TemplateParamError,
    );
    assert.throws(() => buildTemplateComponents({ components: [{ type: 'HEADER', format: 'VIDEO' }], contact }), TemplateParamError);
  });
});
