import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ShieldAlert } from 'lucide-react'
import { addCatalogBook } from '../../libraryData'

const CATEGORIES = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English', 'Tamil']
const COPY_OPTIONS = ['1', '2', '5', '10', '15', '20', '25', '30', '50', '100']
const SHELVES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']
const LANGUAGES = ['English', 'Tamil', 'Hindi']

const EMPTY_FORM = {
    id: '',
    title: '',
    category: '',
    author: '',
    publishedYear: '',
    totalCopies: '',
    availableCopies: '',
    shelf: '',
    publisher: '',
    isbn: '',
    language: '',
    edition: '',
}

const inputClass = 'text-sm font-normal text-[#1E1E1E] border border-[#D9D9D9] rounded-md px-2 py-3 w-full'
const labelClass = 'text-base font-medium text-[#1E1E1E]'

const AddBooks = () => {
    const [form, setForm] = useState(EMPTY_FORM)
    const [saving, setSaving] = useState(false)
    const [result, setResult] = useState(null)

    const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

    const onDiscard = () => {
        setForm(EMPTY_FORM)
        setResult(null)
    }

    const onSave = async (event) => {
        event.preventDefault()
        if (saving) return
        const total = Number(form.totalCopies)
        const available = form.availableCopies === '' ? total : Number(form.availableCopies)
        if (!form.title.trim()) return setResult({ ok: false, message: 'Enter the book title.' })
        if (!form.totalCopies) return setResult({ ok: false, message: 'Select the total number of copies.' })
        if (available > total) return setResult({ ok: false, message: 'Available copies cannot be more than total copies.' })
        setSaving(true)
        setResult(null)
        const saved = await addCatalogBook({ ...form, totalCopies: total, availableCopies: available })
        setSaving(false)
        if (saved.success) {
            setResult({ ok: true, message: `${saved.message} Book ID: ${saved.book.id}.` })
            setForm(EMPTY_FORM)
        } else {
            setResult({ ok: false, message: saved.message })
        }
    }

    return (
        <form onSubmit={onSave}>
            <div className='bg-white rounded-2xl shadow-md p-4'>
                <h2 className='text-xl font-semibold text-black'>Book Information</h2>

                <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-6 lg:mt-8 mt-2'>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-id' className={labelClass}>Book ID (optional):</label>
                        <input id='book-id' type='text' value={form.id} onChange={update('id')} placeholder='Generated if left empty' className={inputClass} />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-title' className={labelClass}>Title:</label>
                        <input id='book-title' type='text' value={form.title} onChange={update('title')} required className={inputClass} />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-category' className={labelClass}>Category:</label>
                        <select id='book-category' value={form.category} onChange={update('category')} className={inputClass}>
                            <option value=''>Select category</option>
                            {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                        </select>
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-author' className={labelClass}>Author:</label>
                        <input id='book-author' type='text' value={form.author} onChange={update('author')} className={inputClass} />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-year' className={labelClass}>Published Year:</label>
                        <input id='book-year' type='number' min='1000' max='2100' value={form.publishedYear} onChange={update('publishedYear')} className={inputClass} />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-total' className={labelClass}>Total Copies:</label>
                        <select id='book-total' value={form.totalCopies} onChange={update('totalCopies')} required className={inputClass}>
                            <option value=''>Select total copies</option>
                            {COPY_OPTIONS.map((count) => <option key={count} value={count}>{count}</option>)}
                        </select>
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-available' className={labelClass}>Available Copies:</label>
                        <select id='book-available' value={form.availableCopies} onChange={update('availableCopies')} className={inputClass}>
                            <option value=''>Same as total</option>
                            <option value='0'>0</option>
                            {COPY_OPTIONS.map((count) => <option key={count} value={count}>{count}</option>)}
                        </select>
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-shelf' className={labelClass}>Shelf Location:</label>
                        <select id='book-shelf' value={form.shelf} onChange={update('shelf')} className={inputClass}>
                            <option value=''>Select shelf location</option>
                            {SHELVES.map((shelf) => <option key={shelf} value={shelf}>{shelf}</option>)}
                        </select>
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-publisher' className={labelClass}>Publisher Name:</label>
                        <input id='book-publisher' type='text' value={form.publisher} onChange={update('publisher')} className={inputClass} />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-isbn' className={labelClass}>ISBN Number:</label>
                        <input id='book-isbn' type='text' value={form.isbn} onChange={update('isbn')} className={inputClass} />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-language' className={labelClass}>Language:</label>
                        <select id='book-language' value={form.language} onChange={update('language')} className={inputClass}>
                            <option value=''>Select language</option>
                            {LANGUAGES.map((language) => <option key={language} value={language}>{language}</option>)}
                        </select>
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='book-edition' className={labelClass}>Edition:</label>
                        <input id='book-edition' type='text' value={form.edition} onChange={update('edition')} className={inputClass} />
                    </div>
                </div>
            </div>

            {result && (
                <div
                    role={result.ok ? 'status' : 'alert'}
                    className={`mt-4 p-4 rounded-xl text-sm flex items-center gap-2 border ${
                        result.ok ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                >
                    {result.ok ? <CheckCircle2 className='w-4 h-4 shrink-0' /> : <ShieldAlert className='w-4 h-4 shrink-0' />}
                    <span className='font-medium'>{result.message}</span>
                    {result.ok && (
                        <Link to='/librarian/book-management/book-list' className='ml-auto font-semibold underline'>View catalogue</Link>
                    )}
                </div>
            )}

            <div className='flex sm:justify-end justify-center gap-x-4 mt-6'>
                <button
                    type='button'
                    onClick={onDiscard}
                    className='bg-white text-[#515DEF] text-sm text-center px-12 py-2 rounded-md border border-[#515DEF] hover:bg-[#515DEF] hover:text-white hover:border-[#515DEF] transition-all duration-200 cursor-pointer md:w-auto w-full'
                >
                    Discard Changes
                </button>
                <button
                    type='submit'
                    disabled={saving}
                    className='bg-[#515DEF] text-white text-sm text-center px-12 py-2 rounded-md border border-[#515DEF] hover:opacity-90 transition-all duration-200 cursor-pointer md:w-auto w-full disabled:opacity-60 disabled:cursor-not-allowed'
                >
                    {saving ? 'Saving…' : 'Save Changes'}
                </button>
            </div>
        </form>
    )
}

export default AddBooks
