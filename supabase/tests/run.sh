#!/bin/sh
# Tests every migration and its privacy rules on a throwaway Postgres. Needs Docker running.
cd "$(dirname "$0")/.." || exit 1
box=wardrobe-db-test-$$
trap 'docker rm -f $box >/dev/null 2>&1' EXIT
docker run -d --rm --name $box -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16 >/dev/null || exit 1
# The image restarts once while setting up, so wait for the network port, which only the final start opens.
until docker exec $box pg_isready -q -h 127.0.0.1 -U postgres; do sleep 0.3; done
docker cp -q reports $box:reports || exit 1
for test in tests/*.sql; do
  [ "$test" = tests/fake_supabase.sql ] && continue
  db=$(basename "$test" .sql)_test
  docker exec $box createdb -U postgres "$db"
  cat tests/fake_supabase.sql migrations/*.sql "$test" |
    docker exec -i $box psql -U postgres -d "$db" -v ON_ERROR_STOP=1 -q -A || exit 1
done
echo "All database tests passed"
