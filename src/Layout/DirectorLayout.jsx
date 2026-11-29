import DirectorRoutes from '../Routes/DirectorRoutes'
import createPortalLayout from './createPortalLayout'
import { hydrateRecognitionFromApi } from '../Common/Recognition/recognitionData'
import { hydrateSomFromApi } from '../Common/StudentStarRatings/somChecklist'

export default createPortalLayout({
    roleKey: 'director',
    RoutesComponent: DirectorRoutes,
    hydrate: async () => {
        await hydrateRecognitionFromApi()
        await hydrateSomFromApi()
    },
})

