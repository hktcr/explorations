import json
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
from unittest import TestCase
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from build_news import load_news, catalog, build
from portal_latest import synchronise, recent_records

class NewsCatalog(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.path = self.root/'nyhetsrapporter/utgavor.json'
        self.path.parent.mkdir()
        self.rows = json.loads((Path(__file__).resolve().parents[1]/'nyhetsrapporter/utgavor.json').read_text())
        self.path.write_text(json.dumps(self.rows))

    def test_archive_not_reannounced_and_receipt_is_required(self):
        state = {'known':{},'events':{}}
        cats = {'nyheter':catalog(self.root)}
        synchronise(state,cats)
        events = state['events']['nyheter']
        self.assertFalse(any('20261215-' in e['href'] for e in events))
        self.assertTrue(all(not item['published'] for item in recent_records(state,cats)))
        build(self.root,state)
        manifest = self.path.with_name('manifest.json')
        self.assertTrue(all('20261215-' in e['id'] for e in json.loads(manifest.read_text())['editions']))
        count = len(events)
        events[-1].update(at='2030-01-01T10:23:42Z',commit='a'*40)
        synchronise(state,cats)
        build(self.root,state)
        self.assertEqual(count,len(events))
        self.assertEqual(json.loads(manifest.read_text())['latest']['id'],self.rows[0]['id'])
        self.assertEqual(len([x for x in recent_records(state,cats) if x['published']]),1)

    def test_invalid_or_private_input_stops_build(self):
        for change in [{'id':'../test'}, {'checkedAt':'2026-12-16T01:00:00'}, {'state':'draft'}, {'articles':[]}]:
            self.path.write_text(json.dumps([{**self.rows[0], **change}]))
            with self.assertRaises((ValueError,KeyError)):
                load_news(self.root)
        self.rows[0]['articles'][0]['sources']=[['Privat','https://drive.google.com/test']]
        self.path.write_text(json.dumps(self.rows))
        with self.assertRaises(ValueError):
            load_news(self.root)
