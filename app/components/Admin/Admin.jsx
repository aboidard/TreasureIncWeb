import React, { useState } from 'react'
import Dashboard from './Dashboard'
import ListUsers from './ListUsers'
import EditUser from './EditUser'
import Maintenance from './Maintenance'
import Gifts from './Gifts'
import Events from './Events'
import Arena from './Arena'
import News from './News'
import Portals from './Portals'
import Characters from './Characters'
import Config from './Config'

const TABS = [
    { id: 'dashboard', label: 'Tableau de bord' },
    { id: 'users', label: 'Joueurs' },
    { id: 'gifts', label: 'Cadeaux' },
    { id: 'events', label: 'Évènements' },
    { id: 'arena', label: 'Arène' },
    { id: 'news', label: 'Nouveautés' },
    { id: 'portals', label: 'Portails' },
    { id: 'characters', label: 'Personnages' },
    { id: 'maintenance', label: 'Maintenance' },
    { id: 'config', label: 'Export / import' },
]

/**
 * Admin back-office: the web interface of Maestro.
 * Every call goes through the /api/admin/* routes of this Next server.
 */
function Admin() {
    const [tab, setTab] = useState('dashboard')
    const [selected, setSelected] = useState(null)
    // public key pre-filled in the gift form when coming from a player sheet
    const [giftTarget, setGiftTarget] = useState(null)

    const selectUser = (user, { created = false } = {}) => setSelected({ user, created })

    return (
        <div className="flex flex-col text-white mx-4 md:mx-20 my-6 readableFont">
            <nav className="flex flex-wrap gap-2 mb-6">
                {TABS.map(t => (
                    <button key={t.id} type="button" onClick={() => { setTab(t.id); setSelected(null); setGiftTarget(null) }}
                        className={`font-kenvector px-4 py-2 rounded-md text-sm focus:outline-none ${tab === t.id ? 'bg-gray-500 ring-2 ring-black text-white' : 'bg-gray-900 text-gray-300 hover:bg-gray-700'}`}>
                        {t.label}
                    </button>
                ))}
            </nav>
            {tab === 'dashboard' && <Dashboard />}
            {tab === 'users' && (selected
                ? <EditUser key={selected.user.publicKey} user={selected.user} created={selected.created} onBack={() => setSelected(null)}
                    onSendGift={publicKey => { setGiftTarget(publicKey); setTab('gifts') }} />
                : <ListUsers onSelect={selectUser} />)}
            {tab === 'gifts' && <Gifts key={giftTarget || 'new'} initialPublicKey={giftTarget} />}
            {tab === 'events' && <Events />}
            {tab === 'arena' && <Arena />}
            {tab === 'news' && <News />}
            {tab === 'portals' && <Portals />}
            {tab === 'characters' && <Characters />}
            {tab === 'maintenance' && <Maintenance />}
            {tab === 'config' && <Config />}
        </div>
    )
}

export default Admin
