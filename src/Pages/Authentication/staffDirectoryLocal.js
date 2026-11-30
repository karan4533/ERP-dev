import { AUTHENTICATION_CATEGORIES } from './enterpriseUserDirectory'

// Optional, local-only staff list (staffDirectory.local.js is git-ignored).
// When the file is absent (CI, other machines) the list is simply empty.
// This feeds only the sign-in picker. It is NOT merged into ENTERPRISE_USER_DIRECTORY,
// so it never changes account lookup or the demo-login fallback.
const loadLocalStaff = () => {
    try {
        const modules = import.meta.glob('./staffDirectory.local.js', { eager: true })
        return Object.values(modules)[0]?.STAFF_DIRECTORY_LOCAL ?? []
    } catch {
        return []
    }
}

const categoryForRole = (role) =>
    AUTHENTICATION_CATEGORIES.find(
        (category) => !category.name.startsWith('All Roles') && category.roles.includes(role)
    )?.name || 'Staff'

export const LOCAL_STAFF_DIRECTORY = loadLocalStaff().map((entry) => ({
    ...entry,
    category: categoryForRole(entry.role),
    avatarColor: entry.avatarColor || '#64748B',
}))
