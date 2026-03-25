"""Seed the database with sample data for testing.

Usage: python scripts/seed.py
Requires: API running at http://localhost:8000
"""

import httpx
import sys

API_URL = "http://localhost:8000/api"
ADMIN_TOKEN = "dev-token-123"

# Sample articles based on real public domain news patterns
SAMPLE_ARTICLES = [
    {
        "url": "https://example.com/article/ias-officer-transfer-up-2024",
        "title": "IAS officer Rajesh Kumar transferred from Lucknow to Varanasi amid corruption probe",
        "body": """Senior IAS officer Rajesh Kumar (2005 batch, UP cadre) has been transferred from his post
as District Magistrate of Lucknow to Varanasi. The transfer comes amid an ongoing investigation by the
Lokayukta into allegations of corruption in the Smart City project. Kumar had been serving as DM Lucknow
since 2022. His predecessor, Anita Sharma (IAS, 2003 batch), who now serves as Secretary in the Urban
Development department, had also faced similar allegations during her tenure.

The Lokayukta investigation, led by retired Justice S.K. Mishra, found discrepancies in contract
awards worth Rs 200 crore. CBI has registered a preliminary enquiry. Kumar's close associate,
IPS officer Vikram Singh (2006 batch), currently serving as SSP Lucknow, has also been transferred to
a non-sensitive post in the Police Headquarters.

Sources say Kumar and Vikram Singh were known to be close associates, having served together in
Allahabad (now Prayagraj) during 2015-2018. Both officers are connected to businessman Ravi Gupta,
who was awarded multiple contracts during Kumar's tenure as DM.""",
        "source": "The Times of India",
        "published_at": "2024-01-15T10:00:00",
        "author": "Staff Reporter",
    },
    {
        "url": "https://example.com/article/judge-assets-case-2024",
        "title": "High Court judge Justice Pradeep Verma faces inquiry over disproportionate assets",
        "body": """The Supreme Court collegium has taken note of a complaint against Allahabad High Court
Justice Pradeep Verma regarding disproportionate assets. Justice Verma, who was elevated to the High
Court in 2019, allegedly owns properties worth Rs 50 crore, far exceeding his known sources of income.

The complaint, filed by advocate Suresh Mishra, alleges that Justice Verma's son, Amit Verma, received
favorable government contracts worth Rs 100 crore from the UP government during the tenure of
IAS officer Rajesh Kumar as DM Lucknow. The complaint further alleges that Rajesh Kumar was
instrumental in ensuring favorable postings for his wife, Meena Kumar (IAS, 2008 batch, currently
posted as CDO Varanasi).

The Supreme Court has referred the matter to the Chief Justice of the Allahabad High Court for
in-house inquiry under the 1997 Restatement of Values.""",
        "source": "LiveLaw",
        "published_at": "2024-02-10T14:00:00",
        "author": "Legal Correspondent",
    },
    {
        "url": "https://example.com/article/ips-drug-nexus-mh-2024",
        "title": "Maharashtra IPS officer suspended for alleged links with drug cartel",
        "body": """IPS officer Deepak Patil (2008 batch, Maharashtra cadre), serving as DCP Zone 3 Mumbai,
has been suspended pending inquiry into his alleged links with a drug cartel operating in western
Maharashtra. The Maharashtra ATS, led by DIG Sanjay Jadhav (IPS, 2004 batch), conducted raids
that revealed Patil's connection with arrested drug lord Imran Sheikh.

According to ATS sources, Patil had been providing intelligence about upcoming raids to the cartel.
Phone records show 47 calls between Patil and associates of Imran Sheikh over the past six months.

The investigation also revealed that Patil's transfers over the last five years followed a pattern —
he was consistently posted in areas with active drug trade routes. His posting orders were signed by
then Additional Chief Secretary (Home) Suresh Deshmukh (IAS, 2000 batch, Maharashtra cadre), who
retired last year.

Former Mumbai Police Commissioner Anil Desai (IPS, 1998 batch) has called for a comprehensive inquiry
into the nexus between corrupt police officers and organized crime.""",
        "source": "Indian Express",
        "published_at": "2024-03-05T08:30:00",
        "author": "Crime Bureau",
    },
    {
        "url": "https://example.com/article/ias-tender-scam-ka-2024",
        "title": "Karnataka IAS officers booked in Rs 500 crore tender scam",
        "body": """The Karnataka Lokayukta has booked two senior IAS officers in connection with a Rs 500
crore road construction tender scam. Principal Secretary (PWD) Ramesh Hegde (IAS, 2001 batch,
Karnataka cadre) and Commissioner (BBMP) Kavita Nair (IAS, 2004 batch, Karnataka cadre) have been
named in the FIR.

The investigation revealed that contracts were split into smaller packages to avoid scrutiny and
awarded to firms linked to the officers' family members. Ramesh Hegde's brother-in-law, Sunil Rao,
received contracts worth Rs 120 crore through his company Infra Build Corp.

Kavita Nair reportedly influenced the technical evaluation committee. Her husband, retired IRS officer
Mohan Nair, serves as a consultant to one of the beneficiary firms.

The case came to light after RTI activist Priya Reddy filed complaints with both the Lokayukta and
the CBI. The officers have denied all allegations and called the complaints politically motivated.

Chief Minister's office has ordered both officers to be transferred to non-sensitive posts pending
investigation. Ramesh Hegde has been moved to the Department of Archaeology, while Kavita Nair has
been posted as Managing Director of Karnataka State Handicrafts Corporation.""",
        "source": "Deccan Herald",
        "published_at": "2024-03-20T11:00:00",
        "author": "Bangalore Bureau",
    },
]


def seed():
    print("Seeding BueroApp with sample articles...")
    print(f"API: {API_URL}")
    print()

    with httpx.Client(timeout=120) as client:
        # Check health
        try:
            health = client.get(f"{API_URL}/health")
            health.raise_for_status()
            print(f"API is healthy: {health.json()}")
        except Exception as e:
            print(f"ERROR: Cannot reach API at {API_URL}: {e}")
            print("Make sure the API is running (docker compose up)")
            sys.exit(1)

        # Ingest articles
        for i, article in enumerate(SAMPLE_ARTICLES, 1):
            print(f"\n[{i}/{len(SAMPLE_ARTICLES)}] Ingesting: {article['title'][:60]}...")
            try:
                resp = client.post(
                    f"{API_URL}/ingest/article",
                    json=article,
                    headers={"x-admin-token": ADMIN_TOKEN},
                )
                resp.raise_for_status()
                result = resp.json()
                print(f"  Status: {result['status']}")
                if result['status'] == 'processed':
                    print(f"  Persons found: {result.get('persons_found', 0)}")
                    print(f"  Relationships: {result.get('relationships_found', 0)}")
                    print(f"  Allegations: {result.get('allegations_found', 0)}")
                elif result['status'] == 'extraction_failed':
                    print(f"  Error: {result.get('error', 'unknown')}")
            except Exception as e:
                print(f"  ERROR: {e}")

    print("\n✓ Seed complete!")
    print(f"  Visit http://localhost:3000 to see the dashboard")


if __name__ == "__main__":
    seed()
