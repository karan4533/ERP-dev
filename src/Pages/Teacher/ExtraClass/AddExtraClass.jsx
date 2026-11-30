import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import ExtraClassForm from './Components/ExtraClassForm'
import { createExtraClass, getExtraClassValidationError, hydrateExtraClassesFromApi } from './extraClassData'
import { EXTRA_CLASS_FORM_ID } from './extraClassRules'

const AddExtraClass = ({ listPath = null }) => {
    const navigate = useNavigate()
    const location = useLocation()
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    // Opening this page directly (new tab, refresh) must load the server list before a save can run.
    useEffect(() => {
        hydrateExtraClassesFromApi().catch((err) => {
            setError(err?.message || 'Could not load extended classes. Refresh the page and try again.')
        })
    }, [])

    const resolvedListPath = listPath || (
        location.pathname.startsWith('/principal')
            ? '/principal/class/extra-class'
            : location.pathname.startsWith('/coordinator')
                ? '/coordinator/class/extra-class'
                : '/teacher/class/extra-class'
    )

    const handleSave = async (values) => {
        const message = getExtraClassValidationError(values)
        if (message) {
            setError(message)
            return
        }
        setSaving(true)
        setError('')
        try {
            await createExtraClass(values)
            navigate(resolvedListPath)
        } catch (err) {
            setError(err?.message || 'Could not save the extended class. Please try again.')
            setSaving(false)
        }
    }

    return (
        <section>
            <div className='bg-white rounded-2xl shadow-md p-4'>
                <h2 className='text-xl font-semibold text-black'>Extended Class Information</h2>
                <ExtraClassForm onSubmit={handleSave} />
            </div>

            {error && (
                <p role='alert' className='mt-4 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-4 py-2'>
                    {error}
                </p>
            )}

            <div className='flex sm:justify-end justify-center gap-x-4 mt-6'>
                <button
                    type='button'
                    onClick={() => navigate(resolvedListPath)}
                    className='bg-white text-[#515DEF] text-sm text-center px-12 py-2 rounded-md border border-[#515DEF] hover:bg-[#515DEF] hover:text-white hover:border-[#515DEF] transition-all duration-200 cursor-pointer md:w-auto w-full'
                >
                    Discard Changes
                </button>
                <button
                    type='submit'
                    form={EXTRA_CLASS_FORM_ID}
                    disabled={saving}
                    className='bg-[#515DEF] text-white text-sm text-center px-12 py-2 rounded-md border border-[#515DEF] hover:opacity-90 transition-all duration-200 cursor-pointer md:w-auto w-full disabled:opacity-60 disabled:cursor-not-allowed'
                >
                    {saving ? 'Saving…' : 'Save Changes'}
                </button>
            </div>
        </section>
    )
}

export default AddExtraClass
