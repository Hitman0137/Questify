import WorldMapView from '../components/WorldMapView'

const WORLD_SPECS = [
  { order: 1, name: 'Foundations', gameName: 'Syntax Plains', count: 6, bossName: 'Syntax Sentinel' },
  { order: 2, name: 'Functions & Data', gameName: 'Logic Forest', count: 6, bossName: 'Closure Hydra' },
  { order: 3, name: 'Modern JS', gameName: 'Array Citadel', count: 6, bossName: 'Prototype Warden' },
  { order: 4, name: 'Async JS', gameName: 'Async Abyss', count: 7, bossName: 'Event Loop Leviathan' },
  { order: 5, name: 'DOM & Architecture', gameName: 'DOM Spire', count: 7, bossName: 'Architect Phantom' },
]

function buildDemoWorlds() {
  let globalIndex = 0

  return WORLD_SPECS.map((spec) => {
    const missions = []
    for (let i = 1; i <= spec.count; i += 1) {
      globalIndex += 1
      const isBoss = i === spec.count
      const isCompleted = globalIndex <= 8
      const unlocked = globalIndex <= 9

      missions.push({
        _id: `demo-m-${globalIndex}`,
        order: globalIndex,
        title: isBoss ? spec.bossName : `Mission ${globalIndex}: JS Core ${globalIndex}`,
        gameName: isBoss ? spec.bossName : `Quest ${globalIndex}`,
        isBoss,
        xpReward: isBoss ? 300 : 100 + globalIndex * 10,
        topicTags: isBoss ? ['boss-battle', spec.name.toLowerCase()] : ['javascript', `world-${spec.order}`],
        isCompleted,
        unlocked,
      })
    }

    return {
      _id: `demo-w-${spec.order}`,
      order: spec.order,
      name: spec.name,
      gameName: spec.gameName,
      unlocked: spec.order <= 2,
      missions,
    }
  })
}

const DEMO_WORLDS = buildDemoWorlds()

export default function WorldMapDemo() {
  return <WorldMapView worlds={DEMO_WORLDS} finalProjectUnlocked={false} />
}
