import test from 'node:test'
import assert from 'node:assert/strict'
import User from '../models/user.js'
import { createClient, createEmployee, getUser, updateUser } from '../controllers/user.js'
import { createMockResponse, createMockUser, createNextSpy } from './helpers.js'

const originalUserMethods = {
    findOne: User.findOne,
    findById: User.findById,
    findByIdAndUpdate: User.findByIdAndUpdate,
    create: User.create,
}

const restoreUserMethods = () => {
    Object.assign(User, originalUserMethods)
}

test.afterEach(() => {
    restoreUserMethods()
})

test('createClient validates input before writing to the database', async () => {
    let createCalled = false
    User.create = async () => {
        createCalled = true
    }

    const req = {
        body: {
            firstName: '',
            lastName: 'Client',
            username: 'bad username!',
            phone: '12',
        },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await createClient(req, res, next)

    assert.equal(createCalled, false)
    assert.equal(next.lastError().status, 400)
    assert.equal(res.body, null)
})

test('createClient creates a client role and strips password from response', async () => {
    const createdPayloads = []
    User.findOne = async () => null
    User.create = async (payload) => {
        createdPayloads.push(payload)
        return createMockUser({ ...payload, _id: 'client-id', password: 'should-not-leak' })
    }

    const req = {
        body: {
            firstName: 'Test',
            lastName: 'Client',
            username: 'testclient',
            phone: '1234567890',
            email: 'TEST.CLIENT@EXAMPLE.COM',
            role: 'super_admin',
            password: 'bad-input',
        },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await createClient(req, res, next)

    assert.equal(next.calls.length, 0)
    assert.equal(res.statusCode, 200)
    assert.equal(createdPayloads[0].role, 'client')
    assert.equal(createdPayloads[0].password, undefined)
    assert.equal(res.body.result.role, 'client')
    assert.equal(res.body.result.password, undefined)
    assert.equal(res.body.result.email, 'test.client@example.com')
})

test('createEmployee validates password and does not create invalid employees', async () => {
    let createCalled = false
    User.findOne = async () => null
    User.create = async () => {
        createCalled = true
    }

    const req = {
        body: {
            firstName: 'Test',
            lastName: 'Employee',
            username: 'testemployee',
            phone: '1234567890',
            password: 'short',
        },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await createEmployee(req, res, next)

    assert.equal(createCalled, false)
    assert.equal(next.lastError().status, 400)
    assert.match(next.lastError().message, /Password/)
})

test('createEmployee hashes password, forces employee role, and strips password from response', async () => {
    const createdPayloads = []
    User.findOne = async () => null
    User.create = async (payload) => {
        createdPayloads.push(payload)
        return createMockUser({ ...payload, _id: 'employee-id', password: payload.password })
    }

    const req = {
        body: {
            firstName: 'Test',
            lastName: 'Employee',
            username: 'testemployee',
            phone: '1234567890',
            email: 'employee@example.com',
            password: 'strong-password',
            role: 'super_admin',
        },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await createEmployee(req, res, next)

    assert.equal(next.calls.length, 0)
    assert.equal(res.statusCode, 200)
    assert.equal(createdPayloads[0].role, 'employee')
    assert.notEqual(createdPayloads[0].password, 'strong-password')
    assert.match(createdPayloads[0].password, /^\$2[aby]\$/)
    assert.equal(res.body.result.password, undefined)
})

test('updateUser only persists whitelisted fields and strips password from response', async () => {
    const updateCalls = []
    User.findById = async () => createMockUser({ _id: 'client-id', role: 'client' })
    User.findOne = async () => null
    User.findByIdAndUpdate = async (userId, update, options) => {
        updateCalls.push({ userId, update, options })
        return createMockUser({
            _id: userId,
            ...update.$set,
            role: 'client',
            password: 'should-not-leak',
        })
    }

    const req = {
        params: { userId: 'client-id' },
        body: {
            firstName: 'Updated',
            role: 'super_admin',
            password: 'bad-input',
            uid: '999999',
        },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await updateUser(req, res, next)

    assert.equal(next.calls.length, 0)
    assert.deepEqual(updateCalls[0].update, { $set: { firstName: 'Updated' } })
    assert.equal(updateCalls[0].options.runValidators, true)
    assert.equal(res.body.result.firstName, 'Updated')
    assert.equal(res.body.result.role, 'client')
    assert.equal(res.body.result.password, undefined)
})

test('updateUser rejects duplicate user fields owned by another user', async () => {
    User.findById = async () => createMockUser({ _id: 'client-id' })
    User.findOne = async () => createMockUser({ _id: 'other-user-id', username: 'existinguser' })

    const req = {
        params: { userId: 'client-id' },
        body: { username: 'existinguser' },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await updateUser(req, res, next)

    assert.equal(next.lastError().status, 400)
    assert.match(next.lastError().message, /Username already exist/)
    assert.equal(res.body, null)
})

test('getUser returns 404 when the user does not exist', async () => {
    User.findById = async () => null

    const req = { params: { userId: 'missing-user-id' } }
    const res = createMockResponse()
    const next = createNextSpy()

    await getUser(req, res, next)

    assert.equal(next.lastError().status, 404)
    assert.match(next.lastError().message, /User not exist/)
    assert.equal(res.body, null)
})

test('updateUser returns 404 when the user does not exist', async () => {
    User.findById = async () => null

    const req = {
        params: { userId: 'missing-user-id' },
        body: { firstName: 'Updated' },
    }
    const res = createMockResponse()
    const next = createNextSpy()

    await updateUser(req, res, next)

    assert.equal(next.lastError().status, 404)
    assert.match(next.lastError().message, /User not exist/)
    assert.equal(res.body, null)
})
