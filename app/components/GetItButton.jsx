import React from 'react'

export default function GetItButton({ className = "", toggleModal }) {

    return (
        <button onClick={toggleModal}
            className={"px-8 py-3 md:px-10 md:py-4 text-2xl md:text-3xl text-yellow-900 bg-yellow-400 hover:bg-yellow-300 border-4 border-b-8 border-yellow-600 ring-4 ring-black shadow-2xl " + className}>
            Get it
        </button>
    )
}
