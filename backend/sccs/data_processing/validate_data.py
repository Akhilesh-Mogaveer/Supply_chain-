
import pandas as pd

from sccs.utils.paths import resolve_raw_data_paths


def main() -> None:
    raw_companies_path, raw_relations_path = resolve_raw_data_paths()
    relations = pd.read_csv(raw_relations_path)
    companies = pd.read_csv(raw_companies_path)

    company_ids = set(companies["id"])
    supplier_ids = set(relations["supplier_id"])
    customer_ids = set(relations["customer_id"])
    relationship_ids = supplier_ids | customer_ids
    missing_ids = relationship_ids.difference(company_ids)

    print("\nCOMPANIES IN COMPANY DATASET")
    print(len(company_ids))
    print("\nCOMPANIES IN RELATIONSHIP DATASET")
    print(len(relationship_ids))
    print("\nUNMATCHED COMPANY IDs")
    print(missing_ids)
    print("\nNUMBER OF UNMATCHED IDs")
    print(len(missing_ids))


if __name__ == "__main__":
    main()
