import seedJson from "../../data/seed/demo-restaurant.json";
import { RestaurantData } from "@/engine/types";

/** The seed, validated once. Always hand out a fresh copy. */
const parsedSeed = RestaurantData.parse(seedJson);

export function freshSeed(): RestaurantData {
  return structuredClone(parsedSeed);
}
