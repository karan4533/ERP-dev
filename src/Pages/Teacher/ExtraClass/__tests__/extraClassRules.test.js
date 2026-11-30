import test from 'node:test'
import assert from 'node:assert/strict'

import {
    buildExtraClassSection,
    formatExtraClassDate,
    getExtraClassValidationError,
    newExtraClassId,
    normalizeExtraClass,
} from '../extraClassRules.js'

test('a picked date is saved as the same local day, DD-MM-YYYY', () => {
    assert.equal(formatExtraClassDate(new Date(2026, 5, 12)), '12-06-2026')
    assert.equal(formatExtraClassDate(new Date(2026, 0, 1, 23, 59)), '01-01-2026')
    assert.equal(formatExtraClassDate(null), '')
    assert.equal(formatExtraClassDate(new Date('not a date')), '')
})

test('the form reports every missing required field by label', () => {
    const complete = {
        subject: 'Mathematics',
        className: '10',
        section: 'A',
        topic: 'Quadratic Equations',
        date: '12-06-2026',
        startTime: '03:30 PM',
        endTime: '04:30 PM',
        venue: 'Room 204 — Science Block',
        reason: '',
    }
    assert.equal(getExtraClassValidationError(complete), '')
    assert.equal(
        getExtraClassValidationError({ ...complete, topic: '  ', date: '' }),
        'Please fill in: Topic, Date.',
    )
})

test('class and section form the class-section label used in lists', () => {
    assert.equal(buildExtraClassSection('10', 'A'), '10-A')
    assert.equal(buildExtraClassSection('10', ''), '10')
    assert.equal(buildExtraClassSection('', 'B'), 'B')
})

test('a saved row is normalised with a default status and a derived class-section', () => {
    const record = normalizeExtraClass({ id: ' EC-1001 ', className: '9', section: 'C', topic: 'Algebra' })
    assert.equal(record.id, 'EC-1001')
    assert.equal(record.extraClassId, 'EC-1001')
    assert.equal(record.classSection, '9-C')
    assert.equal(record.status, 'Scheduled')
    assert.equal(record.sessionNotes, '')
})

test('new extended class ids are unique and use the EC- prefix', () => {
    const first = newExtraClassId()
    const second = newExtraClassId()
    assert.match(first, /^EC-[0-9A-F]{8}$/)
    assert.notEqual(first, second)
})
