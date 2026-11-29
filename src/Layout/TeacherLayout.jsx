import TeacherRoutes from '../Routes/TeacherRoutes'
import createPortalLayout from './createPortalLayout'
import { hydrateTeacherPortalAssignments } from '../Common/Teacher/teacherAssignedClasses'
import { hydrateEnrolledStudentsFromApi } from '../Common/StudentDatabase/enrolledStudentsData'
import { hydrateOnlineClassesFromApi } from '../Pages/Teacher/OnlineClass/onlineClassData'
import { isApiStudentsEnabled } from '../services/apiClient'
import { hydrateRecognitionFromApi } from '../Common/Recognition/recognitionData'
import { hydrateSomFromApi } from '../Common/StudentStarRatings/somChecklist'

export default createPortalLayout({
    roleKey: 'teacher',
    RoutesComponent: TeacherRoutes,
    hydrate: async () => {
        await hydrateTeacherPortalAssignments({ force: true })
        await hydrateOnlineClassesFromApi()
        if (isApiStudentsEnabled()) await hydrateEnrolledStudentsFromApi()
        await hydrateRecognitionFromApi()
        await hydrateSomFromApi()
    },
})