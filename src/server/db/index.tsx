import { env } from "@/env";
import * as schema from "@/server/db/schema/index";
import type { BuildQueryResult, DBQueryConfig, ExtractTablesWithRelations } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

export const db = drizzle({
    connection: { connectionString: env.DATABASE_URL },
    casing: "snake_case",
    schema,
});

// Helpers

type Schema = typeof schema;
type TSchema = ExtractTablesWithRelations<Schema>;

type IncludeRelation<TTable extends keyof TSchema> = DBQueryConfig<"one" | "many", boolean, TSchema, TSchema[TTable]>["with"];

export type InferResultType<TTable extends keyof TSchema, TWith extends IncludeRelation<TTable> | undefined = undefined> = BuildQueryResult<
    TSchema,
    TSchema[TTable],
    { with: TWith }
>;

export type WithRequired<T, TKey extends keyof T> = T & { [P in TKey]-?: T[P] };
