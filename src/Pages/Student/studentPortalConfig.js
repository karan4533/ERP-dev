/** Default demo student profile for standalone Student login (unchanged behaviour). */
export const DEFAULT_STUDENT_PROFILE = {
    id: 'STU-2024-1042',
    name: 'Arjun Sharma',
    className: '10',
    section: 'A',
    classSection: '10-A',
    rollNumber: '10-A-01',
    admissionNumber: 'ADM-2024-1042',
}

/** Server class names already read "Grade 10", and an unplaced student has no section yet ("—" or blank). */
export const formatGradeSection = (student) => {
    const grade = String(student.className || '').replace(/^grade\s+/i, '').trim()
    const section = String(student.section || '').trim()
    return section && section !== '—' ? `Grade ${grade} - ${section}` : `Grade ${grade}`
}

/** Server-loaded students carry placementStatus; show their admission number, not the database UUID. */
export const getStudentDisplayId = (student) =>
    (student?.placementStatus !== undefined ? student.admissionNumber : '') || student?.id || ''
