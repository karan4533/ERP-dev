import CoordinatorRoutes from '../Routes/CoordinatorRoutes'
import createPortalLayout from './createPortalLayout'
import { hydrateClassTimetablesFromApi } from '../Pages/Principal/ClassTimetable/classTimetableData'
import { hydrateRecognitionFromApi } from '../Common/Recognition/recognitionData'
import { hydrateSomFromApi } from '../Common/StudentStarRatings/somChecklist'

export default createPortalLayout({
    roleKey: 'coordinator',
    RoutesComponent: CoordinatorRoutes,
    hydrate: async () => {
        await hydrateClassTimetablesFromApi()
        await hydrateRecognitionFromApi()
        await hydrateSomFromApi()
    },
})