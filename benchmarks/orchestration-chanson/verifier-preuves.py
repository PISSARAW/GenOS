"""Relecture portable, sans appel modele ni acces a la base locale."""

import argparse
import gzip
import hashlib
import json
from datetime import datetime
from pathlib import Path


def ensure(condition, message):
    if not condition:
        raise ValueError(message)


def load_evidence(path):
    manifest = json.loads(Path(str(path) + '.manifest.json').read_text(encoding='utf-8'))
    compressed = path.read_bytes()
    ensure(hashlib.sha256(compressed).hexdigest() == manifest['sha256'], 'archive hash mismatch')
    raw = gzip.decompress(compressed)
    ensure(hashlib.sha256(raw).hexdigest() == manifest['uncompressedSha256'], 'payload hash mismatch')
    data = json.loads(raw)
    ensure(data['schema'] == 'genos.chanson-orchestration-evidence/v1', 'unknown schema')
    return data


def check_worker(receipt, events):
    expected = ['AGENT_RUNTIME_STARTED', 'AGENT_COMPLETED', 'AGENT_RUNTIME_EXIT_OBSERVED']
    ensure([event['event_type'] for event in events] == expected, 'runtime events missing or reordered')
    ensure(all(event['payload']['executionRunId'] == receipt['runId'] for event in events), 'run mismatch')
    ensure(events[1]['payload']['code'] == 0, 'runtime did not succeed')
    ensure(receipt['result']['completed'] and receipt['result']['verified'], 'worker not verified')
    ensure(receipt['budgetAssessment']['satisfied'], 'worker budget not satisfied')
    native = receipt['semanticVerification']
    ensure(native['domain'] == 'text_constraints' and native['accepted'], 'native gate not accepted')
    ensure(native['costs']['processes'] == 2, 'native process count mismatch')
    ensure(receipt['runId'] in native['eventId'], 'native reference belongs to another run')


def validate_workers(data):
    receipts = data['workerReceipts']
    members = data['teamState']['members']
    ensure(len(receipts) == len(members) == 3, 'expected three workers')
    ensure(len({item['runId'] for item in receipts}) == 3, 'duplicate runs')
    ensure(len({item['workerId'] for item in receipts}) == 3, 'duplicate workers')
    by_worker = {item['workerId']: item for item in receipts}
    previous_exit = None
    timeline = []
    for member in members:
        receipt = by_worker[member['workerId']]
        ensure(receipt['missionId'] == data['request']['missionId'], 'mission mismatch')
        events = [event for event in data['telemetry'] if event['agent_id'] == member['workerId']]
        check_worker(receipt, events)
        start = datetime.fromisoformat(events[0]['created_at'])
        end = datetime.fromisoformat(events[-1]['created_at'])
        ensure(start <= end, 'negative execution duration')
        ensure(previous_exit is None or start >= previous_exit, 'sequential dependency violated')
        previous_exit = end
        timeline.append({'domain': member['domain'], 'workerId': member['workerId'],
                         'runId': receipt['runId'], 'startUtc': str(start), 'exitUtc': str(end)})
    return timeline


def matching_evaluation(handoff, report):
    return any(item['handoffId'] == handoff['handoffId']
               and item['digest'] == handoff['digest']
               and item['version'] == handoff['version'] and item['passed'] is True
               for item in report.get('handoffEvaluations', []))


def validate_handoffs(data):
    edges = data['workGraph']['edges']
    ensure(len(edges) == 3, 'expected three transmissions')
    workers = {item['workerId']: item for item in data['workerReceipts']}
    expected = [('ecriture', 'dramaturgie'), ('ecriture', 'revision_finale'),
                ('dramaturgie', 'revision_finale')]
    domains = {item['workerId']: item['domain'] for item in data['teamState']['members']}
    observed = []
    for edge in edges:
        handoff = edge['handoff']
        ensure(edge['accepted'] and handoff['status'] == 'ACCEPTED', 'handoff not accepted')
        producer = workers[handoff['producer']['agentId']]['evidence']['report']
        consumer = workers[handoff['consumer']['agentId']]['evidence']['report']
        ensure(handoff['artifactPayload']['candidate'] == producer['workerArtifact']['content']['candidate'],
               'delivered text differs from producer text')
        ensure(matching_evaluation(handoff, consumer), 'recipient digest/version evaluation missing')
        observed.append((domains[handoff['producer']['agentId']], domains[handoff['consumer']['agentId']]))
    ensure(sorted(observed) == sorted(expected), 'dependency graph differs from protocol')


def validate_closure(data):
    integration = data['teamState']['execution']['integration']
    ensure(integration['accepted'] and integration['completion']['success'], 'collective refused')
    ensure(all(integration['completion']['closureChecks'].values()), 'closure check failed')
    ensure(data['exit']['exit_code'] == 0, 'CLI exit not successful')
    ensure([item['attempt'] for item in data['attempts']] == list(range(1, 10)), 'history incomplete')
    ensure(all(item['exit']['exit_code'] != 0 for item in data['attempts'][:-1]), 'history mismatch')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    default = Path(__file__).parent / 'evidence/2026-12-12/evidence.json.gz'
    parser.add_argument('--archive', type=Path, default=default)
    data = load_evidence(parser.parse_args().archive)
    timeline = validate_workers(data)
    validate_handoffs(data)
    validate_closure(data)
    print(json.dumps({'archiveConsistent': True, 'missionId': data['request']['missionId'],
                      'timeline': timeline, 'acceptedHandoffs': 3, 'nativeProcesses': 6}, indent=2))


if __name__ == '__main__':
    main()
