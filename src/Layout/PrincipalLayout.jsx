import PrincipalRoutes from '../Routes/PrincipalRoutes'
import createPortalLayout from './createPortalLayout'
import { hydrateClassTimetablesFromApi } from '../Pages/Principal/ClassTimetable/classTimetableData'
import {
    hydrateTeacherAllocationsFromApi,
    hydrateTeachersFromDirectory,
} from '../Pages/Principal/TeacherAllocation/teacherAllocationData'
import { canUseClassDetailsApi, refreshClassCatalog } from '../services/classDetailsApi'
import { hydrateRecognitionFromApi } from '../Common/Recognition/recognitionData'
import { hydrateSomFromApi } from '../Common/StudentStarRatings/somChecklist'

export default createPortalLayout({
    roleKey: 'principal',
    RoutesComponent: PrincipalRoutes,
    hydrate: async () => {
        if (canUseClassDetailsApi()) refreshClassCatalog()
        hydrateClassTimetablesFromApi()
        await hydrateTeacherAllocationsFromApi()
        await hydrateTeachersFromDirectory({ force: true })
        await hydrateRecognitionFromApi()
        await hydrateSomFromApi()
    },
})