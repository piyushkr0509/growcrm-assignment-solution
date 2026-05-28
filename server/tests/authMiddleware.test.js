import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyIsSameUser } from '../middleware/auth.js'
import { createNextSpy } from './helpers.js'

test('verifyIsSameUser allows users to access their own user record', () => {
    const req = {
        params: { userId: 'user-1' },
        user: { _id: 'user-1', role: 'client' },
    }
    const next = createNextSpy()

    verifyIsSameUser(req, {}, next)

    assert.equal(next.calledWithoutError(), true)
})

test('verifyIsSameUser compares ObjectId-like user ids safely', () => {
    const req = {
        params: { userId: '507f1f77bcf86cd799439011' },
        user: {
            _id: { toString: () => '507f1f77bcf86cd799439011' },
            role: 'client',
        },
    }
    const next = createNextSpy()

    verifyIsSameUser(req, {}, next)

    assert.equal(next.calledWithoutError(), true)
})

test('verifyIsSameUser allows managers and super admins to access other user records', () => {
    for (const role of ['manager', 'super_admin']) {
        const req = {
            params: { userId: 'user-1' },
            user: { _id: 'other-user', role },
        }
        const next = createNextSpy()

        verifyIsSameUser(req, {}, next)

        assert.equal(next.calledWithoutError(), true)
    }
})

test('verifyIsSameUser rejects users accessing a different user record', () => {
    const req = {
        params: { userId: 'user-1' },
        user: { _id: 'user-2', role: 'client' },
    }
    const next = createNextSpy()

    verifyIsSameUser(req, {}, next)

    assert.equal(next.lastError().status, 403)
    assert.match(next.lastError().message, /not allowed/)
})
