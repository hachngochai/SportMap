"""Offline tests for the catalog update review plan; no database connection."""
import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("region_update", Path(__file__).with_name("plan-region-update.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class RegionUpdateTests(unittest.TestCase):
    def setUp(self):
        self.current = {"province": dict(id="province", parentId=None, kind="province", label="Province", aliases=[], catalogVersion="v1", geometry={"fixture": 1})}

    def test_removing_or_reusing_a_referenced_id_blocks_publication(self):
        self.assertTrue(module.plan(self.current, {})["blocked"])
        candidate = {"province": dict(self.current["province"], kind="commune")}
        self.assertTrue(module.plan(self.current, candidate)["blocked"])

    def test_geometry_change_requires_review_and_leaves_input_untouched(self):
        candidate = {"province": dict(self.current["province"], geometry={"fixture": 2}, catalogVersion="v2")}
        receipt = module.plan(self.current, candidate)
        self.assertFalse(receipt["applied"])
        self.assertTrue(receipt["changed"][0]["requiresGeometryAndLegacyReview"])
        self.assertNotEqual(receipt["currentHash"], receipt["candidateHash"])
        self.assertEqual(self.current["province"]["catalogVersion"], "v1")

    def test_missing_parent_is_rejected_before_generating_a_plan(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "invalid.ndjson"
            path.write_text('{"id":"ward","parentId":"missing"}\n', encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Missing parent"):
                module.read(path)

    def test_changed_source_cannot_hide_behind_unchanged_geometry(self):
        candidate = {"province": dict(self.current["province"], sourceUrl="https://example.test/new-source")}
        receipt = module.plan(self.current, candidate)
        self.assertIn("sourceUrl", receipt["changed"][0]["fields"])
        self.assertTrue(receipt["changed"][0]["requiresSourceReview"])
        self.assertFalse(receipt["applied"])


if __name__ == "__main__":
    unittest.main()
