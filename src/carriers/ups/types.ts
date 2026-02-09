export interface UpsRateRequest {
  RateRequest: {
    Request: {
      RequestOption: string;
      TransactionReference?: {
        CustomerContext?: string;
      };
    };
    Shipment: {
      Shipper: UpsAddress;
      ShipTo: UpsAddress;
      ShipFrom: UpsAddress;
      Package: UpsPackage[];
    };
  };
}

export interface UpsAddress {
  Name?: string;
  Address: {
    AddressLine: string[];
    City: string;
    StateProvinceCode: string;
    PostalCode: string;
    CountryCode: string;
  };
}

export interface UpsPackage {
  Packaging: {
    Code: string;
  };
  Dimensions?: {
    UnitOfMeasurement: {
      Code: string;
    };
    Length: string;
    Width: string;
    Height: string;
  };
  PackageWeight: {
    UnitOfMeasurement: {
      Code: string;
    };
    Weight: string;
  };
}

export interface UpsRateResponse {
  RateResponse: {
    Response: {
      ResponseStatus: {
        Code: string;
        Description: string;
      };
      Error?: {
        Code: string;
        Description: string;
      }[];
    };
    RatedShipment: UpsRatedShipment[] | UpsRatedShipment; // API can return array or single object
  };
}

export interface UpsRatedShipment {
  Service: {
    Code: string;
    Description?: string;
  };
  TotalCharges: {
    CurrencyCode: string;
    MonetaryValue: string;
  };
}