import Container from '@/components/Container'
import Image from 'next/image'
import countdown from '@/public/countdown.png'
import avatar from '@/public/avatar_ABO.png'
import expeditions from '@/public/screenshots/01_expeditions_combats.png'
import team from '@/public/screenshots/02_equipe_equipement.png'
import summon from '@/public/screenshots/03_invocation_personnage.png'
import recruitment from '@/public/screenshots/04_recrutement_collection.png'
import inventory from '@/public/screenshots/05_inventaire.png'
import forge from '@/public/screenshots/06_forge.png'
import map from '@/public/screenshots/07_carte_expedition.png'
import office from '@/public/screenshots/08_bureau.png'
import mine from '@/public/screenshots/09_mine.png'
import mineBoat from '@/public/screenshots/10_mine_boat.png'
import forgeIngots from '@/public/screenshots/11_forge_ingots.png'
import inventoryTabs from '@/public/screenshots/12_inventory_tabs.png'
import explorationMap from '@/public/screenshots/13_exploration_map.png'

// newest first
const posts = [
    {
        title: "Down the mine",
        date: "December 23, 2026",
        text: [
            "The mine is open! Pick a hero and go down into our brand new match 3 mode. Slide the rows and columns to line up ore, plants, keys, swords and potions: swords hit the monsters, keys open the chests, potions keep you on your feet. The longer you hold out, the more dangerous it gets, and the better the chests.",
            "One detail your predecessor forgot to mention: the boat home is not free. The more you carry, the bigger the boat and the bigger the bill. Keep an eye on the gauge and head home in time, because without enough gold, part of the loot stays on the dock.",
        ],
        images: [{ image: mine, alt: "The mine, a match 3 mode" }, { image: mineBoat, alt: "The bill for the boat home" }],
    },
    {
        title: "Ingots, cloth and a tidy bag",
        date: "December 23, 2026",
        text: [
            "What you bring back from the mine goes straight to the forge. Smelt your ore into ingots, from copper to adamantium, and weave your plants into cloth. Forging a piece of equipment now takes ingots, cloth or both, on top of the gold.",
            "The inventory got a good clean-up too: resources, equipment and treasures each have their own tab, and you can compare a find with what your hero already wears.",
        ],
        images: [{ image: forgeIngots, alt: "Smelting ingots at the forge" }, { image: inventoryTabs, alt: "The inventory and its tabs" }],
    },
    {
        title: "Into the fog",
        date: "December 20, 2026",
        text: [
            "Mordak, Gardakan and Ondrakar are waiting for you. Explore their maps one area at a time, send a scout ahead and use treasure maps to find better loot. Explore a region well enough and the next one opens.",
            "Also new: a raid in Gardakan where three of your heroes face a fearsome boss, a shop with mystery chests and equipment renewed every night, and an XP potion that gives 50% more experience for 30 minutes.",
        ],
        images: [{ image: explorationMap, alt: "The map of Mordak" }],
    },
    {
        title: "The forge is open",
        date: "September 17, 2026",
        text: [
            "Is your inventory overflowing with finds? Head to the forge! Pick an equipment-shaped item, pay the price in gold and turn it into a piece ready to wear.",
            "Its stats depend on its rarity and a good dose of luck: even a lucky charm can become the weapon you were waiting for.",
        ],
        images: [{ image: forge, alt: "The forge" }, { image: inventory, alt: "The inventory" }],
    },
    {
        title: "Portals and heroes",
        date: "May 22, 2025",
        text: [
            "Recruiting goes through the portals: summon one character, or ten at once, and try your luck at an SSS rank. The odds of each rank are shown on the portal, no mystery.",
            "Complete your collection, sort it by rank and mark your favorites to find them in the blink of an eye.",
        ],
        images: [{ image: recruitment, alt: "Recruitment and collection" }, { image: summon, alt: "Summoning a character" }],
    },
    {
        title: "Gear up your team",
        date: "October 8, 2024",
        text: [
            "Helmet, breastplate, weapon, shield, gloves, boots, rings, necklace: every adventurer can now be equipped from head to toe. The color of the frame shows the rarity of the item.",
            "Your heroes earn experience and level up. Check their stats and send the best prepared ones to face the dangers.",
        ],
        images: [{ image: team, alt: "Team and equipment" }],
    },
    {
        title: "Off on an expedition",
        date: "March 14, 2023",
        text: [
            "Pick a destination on the map, check its difficulty in stars and send your adventurer. They climb floor after floor while you run your business.",
            "Several expeditions can run at the same time. Beware of the chest guardians: the stone golem does not like to share.",
        ],
        images: [{ image: map, alt: "Expedition map" }, { image: expeditions, alt: "Expeditions and fights" }],
    },
    {
        title: "Welcome to the office",
        date: "November 24, 2022",
        text: [
            "At Treasure Inc, treasure hunting is serious business. It all starts in your office: this is where you run the company, open your chests and plan the next departures.",
            "Keep an eye on your gold and your rubies, they will help the company grow.",
        ],
        images: [{ image: office, alt: "Your office" }],
    },
]

export default function ChestPage() {
    return (
        <Container title="Blog">
            <br />
            {posts.map((post) => (
                <article key={post.title} className="flex flex-col items-center justify-center text-white m-auto mb-32">
                    <div className="w-11/12 md:w-5/12">
                        <h2 className="text-3xl md:text-5xl">{post.title}</h2>
                        <div className="text-md">
                            <Image src={avatar} alt={"avatar"} width={30} height={30} className="rounded-full" /> <span> by Arnaud Boidard / {post.date}</span>
                        </div>
                        <div className="flex justify-center gap-4 mt-4">
                            {post.images.map(({ image, alt }) => (
                                <div key={alt} className="w-1/2">
                                    <Image src={image} alt={alt} sizes="(min-width: 768px) 20vw, 45vw" className="w-full h-auto" />
                                </div>
                            ))}
                        </div>
                        {post.text.map((paragraph) => <p key={paragraph} className="mt-6">{paragraph}</p>)}
                    </div>
                </article>
            ))}
            <div className="flex flex-col items-center justify-center text-white m-auto mb-32">
                <div className="w-5/12">
                    <div className="text-5xl"> Live ! </div>
                    <div className="text-md">
                        <Image src={avatar} alt={"avatar"} width={30} height={30} className="rounded-full" /> <span> by Arnaud Boidard / July 13, 2022</span>
                    </div>
                    <Image src={countdown} alt={"countdown"} className="object-cover " />
                    <div className="mt-10">
                        Great news ! The open alpha is live ! Keep in touch for more informations about the alpha and the game !
                    </div>
                </div>
            </div>
            <div className="flex flex-col items-center justify-center text-white m-auto mb-32">
                <div className="w-5/12">
                    <div className="text-5xl"> ALPHA ! </div>
                    <div className="text-md">
                        <Image src={avatar} alt={"avatar"} width={30} height={30} className="rounded-full" /> <span> by Arnaud Boidard / september 28, 2021</span>
                    </div>
                    <div className="mt-10">
                        Finaly ! the game came out in android. Send an email at <a id="support" href="mailto://contact@treasure-inc.fr">contact@treasure-inc.fr</a> to download the game and be part of the adventure !
                    </div>
                </div>
            </div>
        </Container>
    )
}
