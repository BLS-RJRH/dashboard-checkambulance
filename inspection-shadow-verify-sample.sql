-- READ ONLY. Replace placeholders with approved sample run UUID and source manifest.
-- A sample is not a complete snapshot: status must stay staging, never promote it.
with checked as (
 select r.row_number,r.row_sha256,jsonb_array_length(r.raw_cells) as cells,
 encode(sha256(convert_to('['||(select string_agg(v::text,',' order by ord)
    from jsonb_array_elements(r.raw_cells) with ordinality a(v,ord))||']','UTF8')),'hex') as calculated
 from inspection_shadow.inspection_rows r where r.run_id='REPLACE_RUN_UUID'::uuid
), aggregate_check as (
 select count(*) as row_count,sum(cells) as cells_count,
 count(*) filter (where row_sha256=calculated) as hash_matches,
 count(distinct row_number) as distinct_ordinals,
 encode(sha256(convert_to('['||string_agg('['||row_number||',"'||calculated||'"]',',' order by row_number)||']','UTF8')),'hex') as actual_manifest
 from checked
)
select s.status,s.expected_rows,a.row_count,a.cells_count,a.hash_matches,a.distinct_ordinals,
 a.actual_manifest=s.content_sha256 and a.actual_manifest='REPLACE_SOURCE_MANIFEST' as manifest_matches,
 (select count(*) from inspection_shadow.active_snapshot) as active_snapshots,
 (select count(*) from information_schema.tables where table_schema='public') as public_tables
from aggregate_check a cross join inspection_shadow.sync_runs s where s.id='REPLACE_RUN_UUID'::uuid;
