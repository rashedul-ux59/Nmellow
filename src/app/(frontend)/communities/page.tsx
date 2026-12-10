import NmellowClient from "@/nmellow/NmellowClient"
import { publicCommunities } from "@/community-feature/cache"

export const metadata = { title: "Communities · nmellow", description: "Find your people around shared ideas." }
export default async function CommunitiesDirectory() {
  return <NmellowClient communitiesEntry initialCommunities={await publicCommunities()} />
}
