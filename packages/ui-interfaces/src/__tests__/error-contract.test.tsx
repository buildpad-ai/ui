/**
 * Every field interface shows the `error` it is handed.
 *
 * VForm's FormField draws no error text of its own: it passes the message to
 * the interface, and the summary at the top of the form lists a visible field
 * by name only. An interface that ignores `error` therefore refuses the user's
 * input without ever saying why. File, FileImage, Files and
 * WorkflowButton did exactly that.
 *
 * The interfaces covered come from the interface manifest, so a new one fails
 * here until it is added to the table below.
 */
import React from 'react';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { DaaSProvider } from '@buildpad/services';
import { INTERFACE_MANIFEST } from '../../../utils/src/interface-manifest';

jest.mock('@buildpad/hooks', () => {
    const file = {
        id: 'f1',
        filename_disk: 'f1.pdf',
        filename_download: 'f1.pdf',
        type: 'application/pdf',
        filesize: 1024,
        uploaded_on: '2024-01-01',
        uploaded_by: 'user-1',
    };
    const daasAPI = {
        get: jest.fn(async () => ({ data: new ArrayBuffer(0), headers: {} })),
        getFile: jest.fn(async () => file),
        getItems: jest.fn(async () => []),
        checkPermission: jest.fn(async () => true),
    };
    return { ...jest.requireActual('@buildpad/hooks'), api: daasAPI, daasAPI };
});

// EditorJS needs layout APIs jsdom does not have; the error text is ours.
jest.mock('@editorjs/editorjs', () => ({
    __esModule: true,
    default: class {
        isReady = Promise.resolve();
        destroy() {}
    },
}));

import { AutocompleteAPI } from '../autocomplete-api';
import { Boolean as BooleanInterface } from '../boolean';
import { CollectionItemDropdown } from '../collection-item-dropdown';
import { Color } from '../color';
import { DateTime } from '../datetime';
import { File as FileInterface } from '../file';
import { FileImage } from '../file-image';
import { Files } from '../files';
import { Input } from '../input';
import { InputBlockEditor } from '../input-block-editor';
import { InputCode } from '../input-code';
import { InputHash } from '../input-hash';
import { ListM2A } from '../list-m2a';
import { ListM2M } from '../list-m2m';
import { ListO2M } from '../list-o2m';
import { Map as MapInterface } from '../map';
import { Repeater } from '../repeater';
import { RichTextHTML } from '../rich-text-html';
import { RichTextMarkdown } from '../rich-text-markdown';
import { SelectDropdown } from '../select-dropdown';
import { SelectDropdownM2O } from '../select-dropdown-m2o';
import { SelectIcon } from '../select-icon';
import { SelectMultipleCheckbox } from '../select-multiple-checkbox';
import { SelectMultipleCheckboxTree } from '../select-multiple-checkbox-tree';
import { SelectMultipleDropdown } from '../select-multiple-dropdown';
import { SelectRadio } from '../select-radio';
import { Slider } from '../slider';
import { SystemPermissions } from '../system-permissions';
import { SystemToken } from '../system-token';
import { Tags } from '../tags';
import { Textarea } from '../textarea';
import { Toggle } from '../toggle';
import { WorkflowButton } from '../workflow-button';

const MESSAGE = 'Refused: probe message';
const choices = [
    { text: 'A', value: 'a' },
    { text: 'B', value: 'b' },
];
const relation = { collection: 'articles', field: 'related', primaryKey: '1', mockItems: [] };

/** exportName -> [component, the props it needs to render at all] */
const INTERFACES: Record<string, [React.ComponentType<any>, Record<string, unknown>]> = {
    AutocompleteAPI: [AutocompleteAPI, { value: '', url: 'https://example.test/{{value}}' }],
    Boolean: [BooleanInterface, { value: false }],
    CollectionItemDropdown: [CollectionItemDropdown, { value: null, selectedCollection: 'articles' }],
    Color: [Color, { value: null }],
    DateTime: [DateTime, { value: null }],
    File: [FileInterface, { value: null }],
    FileImage: [FileImage, { value: null }],
    Files: [Files, { value: [] }],
    Input: [Input, { value: '' }],
    InputBlockEditor: [InputBlockEditor, { value: null }],
    InputCode: [InputCode, { value: '' }],
    InputHash: [InputHash, { value: '' }],
    ListM2A: [ListM2A, relation],
    ListM2M: [ListM2M, relation],
    ListO2M: [ListO2M, relation],
    Map: [MapInterface, { value: null }],
    Repeater: [Repeater, { value: [], fields: [] }],
    RichTextHTML: [RichTextHTML, { value: '' }],
    RichTextMarkdown: [RichTextMarkdown, { value: '' }],
    SelectDropdown: [SelectDropdown, { value: null, choices }],
    SelectDropdownM2O: [SelectDropdownM2O, { ...relation, value: null }],
    SelectIcon: [SelectIcon, { value: null }],
    SelectMultipleCheckbox: [SelectMultipleCheckbox, { value: [], choices }],
    SelectMultipleCheckboxTree: [SelectMultipleCheckboxTree, { value: [], choices }],
    SelectMultipleDropdown: [SelectMultipleDropdown, { value: [], choices }],
    SelectRadio: [SelectRadio, { value: null, choices }],
    Slider: [Slider, { value: 1 }],
    SystemPermissions: [SystemPermissions, { value: null, collections: [] }],
    SystemToken: [SystemToken, { value: '' }],
    Tags: [Tags, { value: [] }],
    Textarea: [Textarea, { value: '' }],
    Toggle: [Toggle, { value: false }],
    WorkflowButton: [WorkflowButton, { value: null, collection: 'articles', field: 'status' }],
};

const show = (Component: React.ComponentType<any>, props: Record<string, unknown>) =>
    render(
        <MantineProvider>
            <DaaSProvider config={{ url: 'https://daas.test', token: 'test' }} autoFetchUser={false}>
                {React.createElement(Component, { onChange: () => {}, ...props, error: MESSAGE })}
            </DaaSProvider>
        </MantineProvider>,
    );

afterEach(cleanup);

describe('field interfaces show the error they are handed', () => {
    it('covers every interface a form renders that holds a value', () => {
        const rendered = INTERFACE_MANIFEST.filter(
            (e) =>
                e.renders &&
                !('flags' in e && 'presentation' in e.flags) &&
                !e.exportName.startsWith('Group'),
        ).map((e) => e.exportName as string);

        expect(Object.keys(INTERFACES).sort()).toEqual([...new Set(rendered)].sort());
    });

    it.each(Object.entries(INTERFACES))('%s', async (_name, [Component, props]) => {
        show(Component, props);

        await waitFor(() => expect(screen.getAllByText(MESSAGE)).toHaveLength(1));
    });
});

describe('file interfaces show the error in every state', () => {
    const states: Array<[string, Record<string, unknown>]> = [
        ['with a file', { value: 'f1' }],
        ['disabled and empty', { value: null, disabled: true }],
        ['read-only and empty', { value: null, readOnly: true }],
        ['read-only with a file', { value: 'f1', readOnly: true }],
    ];

    it.each(states)('File, %s', async (_state, props) => {
        show(FileInterface, props);
        if (props.value) await screen.findByText('f1.pdf');
        expect(screen.getAllByText(MESSAGE)).toHaveLength(1);
    });

    it.each(states)('FileImage, %s', async (_state, props) => {
        show(FileImage, props);
        if (props.value) await screen.findByTestId('file-image-preview');
        expect(screen.getAllByText(MESSAGE)).toHaveLength(1);
    });

    it.each(states)('Files, %s', async (_state, props) => {
        show(Files, { ...props, value: props.value ? [props.value] : [] });
        if (props.value) await screen.findByText('f1.pdf');
        expect(screen.getAllByText(MESSAGE)).toHaveLength(1);
    });
});
