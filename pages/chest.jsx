import Chest from '@/app/components/Chest'
import Container from '@/components/Container'

export default function ChestPage({ serverVersion }) {
  return (
    <Container title="Chest">
      <p className="text-center">
        Welcome to Treasure INC - chest !
      </p>
      <Chest />
      {serverVersion && <div className="text-center"> server version : {serverVersion}</div>}
    </Container>
  )
}

// read on each request: SERVER_VERSION comes from the environment of the container, not from the build
export async function getServerSideProps() {
  return { props: { serverVersion: process.env.SERVER_VERSION || null } }
}
