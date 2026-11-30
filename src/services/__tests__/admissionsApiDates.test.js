import test from 'node:test'
import assert from 'node:assert/strict'

import { mapAdmissionFromApi, studentLoginAllowedForClass, toIsoDate } from '../admissionsApi.js'

test('a picked calendar date is sent as the same day, not shifted through UTC', () => {
    // A date picker returns local midnight. In timezones ahead of UTC (India) toISOString() gives the day before.
    assert.equal(toIsoDate(new Date(2010, 4, 12)), '2010-05-12')
    assert.equal(toIsoDate(new Date(2026, 0, 1)), '2026-01-01')
    assert.equal(toIsoDate(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
})

test('dates already in ISO or DD-MM-YYYY form are passed through as ISO dates', () => {
    assert.equal(toIsoDate('2010-05-12'), '2010-05-12')
    assert.equal(toIsoDate('2010-05-12T00:00:00.000Z'), '2010-05-12')
    assert.equal(toIsoDate('12-05-2010'), '2010-05-12')
    assert.equal(toIsoDate(''), null)
    assert.equal(toIsoDate(null), null)
    assert.equal(toIsoDate('not a date'), null)
})

test('admission rows keep their created timestamp for the list', () => {
    const mapped = mapAdmissionFromApi({ id: 'a1', admission_code: 'ADM-0001', created_at: '2026-11-30T08:51:30Z' })
    assert.equal(mapped.createdAt, '2026-11-30T08:51:30Z')
})

test('student portal login is limited to Grade 6 and above', () => {
    assert.equal(studentLoginAllowedForClass('X'), true)
    assert.equal(studentLoginAllowedForClass('Grade 10'), true)
    assert.equal(studentLoginAllowedForClass('6'), true)
    assert.equal(studentLoginAllowedForClass('V'), false)
    assert.equal(studentLoginAllowedForClass('LKG'), false)
})
