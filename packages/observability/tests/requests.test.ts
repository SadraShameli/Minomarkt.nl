import { channel } from 'node:diagnostics_channel';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

import { beforeEach, expect, it, vi } from 'vitest';

import { aboutRequest, watchRequests } from '../src/requests.ts';

const { hasFigures, noteRequest } = vi.hoisted(() => ({
    hasFigures: vi.fn(() => true),
    noteRequest: vi.fn(),
}));

vi.mock('../src/figures.ts', () => ({ hasFigures, noteRequest }));

function ask(address: string, method: string) {
    const request = new IncomingMessage(new Socket());
    request.url = address;
    request.method = method;
    const response = new ServerResponse(request);
    channel('http.server.request.start').publish({ request, response });
    return response;
}

beforeEach(() => {
    noteRequest.mockClear();
});

it('watches nothing when there is nobody to tell', () => {
    hasFigures.mockReturnValueOnce(false);
    watchRequests(() => '/menu/');
    ask('/menu/', 'GET').emit('close');
    expect(noteRequest).not.toHaveBeenCalled();
});

it('notes an answer once, with its pattern and never its address', () => {
    watchRequests(({ status }) => (status === 404 ? '~missing' : '/menu/'));
    const response = ask('/menu/?naam=verzonnen', 'GET');
    response.statusCode = 404;
    response.emit('close');
    expect(noteRequest).toHaveBeenCalledExactlyOnceWith(
        {
            'http.request.method': 'GET',
            'http.response.status_class': 'left',
            'http.route': '~missing',
        },
        expect.any(Number),
    );
});

it('knows few words for a method and a status', () => {
    expect(aboutRequest('PROPFIND', '/', 503)).toEqual({
        'http.request.method': '_OTHER',
        'http.response.status_class': '5xx',
        'http.route': '/',
    });
});
