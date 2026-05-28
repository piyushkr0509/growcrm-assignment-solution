export const createMockResponse = () => {
    const res = {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code
            return this
        },
        json(payload) {
            this.body = payload
            return this
        },
    }

    return res
}

export const createNextSpy = () => {
    const calls = []
    const next = (error) => calls.push(error)
    next.calls = calls
    next.lastError = () => calls.find(Boolean)
    next.calledWithoutError = () => calls.some((call) => call === undefined)

    return next
}

export const createMockUser = (overrides = {}) => ({
    _id: 'user-id',
    firstName: 'Test',
    lastName: 'User',
    username: 'testuser',
    phone: '1234567890',
    email: '',
    role: 'client',
    uid: '123456',
    ...overrides,
    toObject() {
        const { toObject, ...document } = this
        return document
    },
})
