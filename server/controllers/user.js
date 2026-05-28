import User from '../models/user.js'
import Lead from '../models/lead.js'
import { createError, isValidDate } from '../utils/error.js'
import bcrypt from 'bcryptjs'
import {
    toSafeUser,
    validateCreateClientPayload,
    validateCreateEmployeePayload,
    validateUpdateUserPayload,
} from '../utils/userValidation.js'

const assertUniqueUserFields = async ({ username, phone, email }, currentUserId = null) => {
    const uniqueFields = [
        ['username', username, 'Username already exist'],
        ['phone', phone, 'Phone already exist'],
        ['email', email, 'Email already exist'],
    ]

    for (const [field, value, message] of uniqueFields) {
        if (!value) continue

        const existingUser = await User.findOne({ [field]: value })
        if (existingUser && existingUser._id.toString() !== currentUserId) {
            throw createError(400, message)
        }
    }
}


export const getUsers = async (req, res, next) => {
    try {

        const users = await User.find()
        res.status(200).json({ result: users.map(toSafeUser), message: 'users fetched seccessfully', success: true })

    } catch (err) {
        next(createError(500, err.message))

    }
}

export const getUser = async (req, res, next) => {
    try {

        const { userId } = req.params
        const findedUser = await User.findById(userId)
        if (!findedUser) return next(createError(401, 'User not exist'))

        res.status(200).json({ result: toSafeUser(findedUser), message: 'user fetched seccessfully', success: true })

    } catch (err) {
        next(createError(500, err.message))

    }
}

export const filterUser = async (req, res, next) => {
    const { startingDate, endingDate, ...filters } = req.query;
    try {
        let query = User.find(filters)

        if (startingDate && isValidDate(startingDate)) {
            const startDate = new Date(startingDate);
            startDate.setHours(0, 0, 0, 0);

            query = query.where('createdAt').gte(startDate);
        }

        if (endingDate && isValidDate(endingDate)) {
            const endDate = new Date(endingDate);
            endDate.setHours(23, 59, 59, 999);

            query = query.where('createdAt').lte(endDate);
        }

        const users = await query.exec()
        res.status(200).json({ result: users.map(toSafeUser) });

    } catch (error) {
        next(createError(500, error.message));
    }
};


export const getClients = async (req, res, next) => {
    try {

        const findedClients = await User.find({ role: 'client' }).sort({ createdAt: -1 })
        res.status(200).json({ result: findedClients.map(toSafeUser), message: 'clients fetched seccessfully', success: true })

    } catch (err) {
        next(createError(500, err.message))

    }
}

export const getEmployeeClients = async (req, res, next) => {
    try {
        let allClients = await User.find({ role: 'client' }).sort({ createdAt: -1 })
        const employeeLeads = await Lead.find({ allocatedTo: { $in: req.user?._id }, isArchived: false })

        // Filter clients based on the condition
        allClients = allClients.filter((client) => {
            return employeeLeads.findIndex(lead => lead.clientPhone.toString() === client.phone.toString()) !== -1
        });

        res.status(200).json({ result: allClients.map(toSafeUser), message: 'clients fetched successfully', success: true });
    } catch (err) {
        next(createError(500, err.message));
    }
};

export const getEmployees = async (req, res, next) => {
    try {

        const findedEmployees = await User.find({ role: 'employee' }).sort({ createdAt: -1 })
        res.status(200).json({ result: findedEmployees.map(toSafeUser), message: 'employees fetched seccessfully', success: true })

    } catch (err) {
        next(createError(500, err.message))
    }
}

export const createClient = async (req, res, next) => {
    try {
        const clientPayload = validateCreateClientPayload(req.body)
        await assertUniqueUserFields(clientPayload)

        const result = await User.create({ ...clientPayload, role: 'client' })
        res.status(200).json({ result: toSafeUser(result), message: 'client created seccessfully', success: true })

    } catch (err) {
        next(err.status ? err : createError(500, err.message))
    }
}
export const createEmployee = async (req, res, next) => {
    try {
        const employeePayload = validateCreateEmployeePayload(req.body)
        await assertUniqueUserFields(employeePayload)

        const hashedPassword = await bcrypt.hash(employeePayload.password, 12)
        const safeEmployeePayload = { ...employeePayload }
        delete safeEmployeePayload.password

        const result = await User.create({ ...safeEmployeePayload, password: hashedPassword, role: 'employee' })
        res.status(200).json({ result: toSafeUser(result), message: 'employee created seccessfully', success: true })

    } catch (err) {
        next(err.status ? err : createError(500, err.message))
    }
}

export const updateUser = async (req, res, next) => {
    try {
        const { userId } = req.params
        const updatePayload = validateUpdateUserPayload(req.body)

        const findedUser = await User.findById(userId)
        if (!findedUser) return next(createError(401, 'User not exist'))

        await assertUniqueUserFields(updatePayload, userId)

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updatePayload },
            { new: true, runValidators: true }
        )

        res.status(200).json({ result: toSafeUser(updatedUser), message: 'User updated successfully', success: true })
    } catch (err) {
        next(err.status ? err : createError(500, err.message))
    }
}

export const updateRole = async (req, res, next) => {
    try {

        const { userId } = req.params
        const { role } = req.body

        const findedUser = await User.findById(userId)
        if (!findedUser) return next(createError(401, 'User not exist'))

        const updatedUser = await User.findByIdAndUpdate(userId, { role }, { new: true })
        res.status(200).json({ result: toSafeUser(updatedUser), message: 'Role updated successfully', success: true })

    } catch (err) {
        next(createError(500, err.message))
    }
}

export const deleteUser = async (req, res, next) => {
    try {
        const { userId } = req.params
        const findedUser = await User.findById(userId)
        if (!findedUser) return next(createError(400, 'User not exist'))

        const deletedUser = await User.findByIdAndDelete(userId)
        res.status(200).json({ result: toSafeUser(deletedUser), message: 'User deleted successfully', success: true })

    } catch (err) {
        next(createError(500, err.message))
    }
}

export const deleteWholeCollection = async (req, res, next) => {
    try {

        const result = await User.deleteMany()
        res.status(200).json({ result, message: 'User collection deleted successfully', success: true })

    } catch (err) {
        next(createError(500, err.message))
    }
}
