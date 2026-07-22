import { DateWrapper } from "../date-wrapper";

export interface MockOnshiResultSpec {
  name?: string;
  nameKana?: string;
  birthdate?: string;
  validFrom?: string;
  validUpto?: string;
}

export function createMockOnshiResult(spec: MockOnshiResultSpec = {}): string {
  const validFrom = spec.validFrom
    ? DateWrapper.fromSqlDate(spec.validFrom).asOnshiDate()
    : "20191001";
  const birthdate = spec.birthdate
    ? DateWrapper.fromSqlDate(spec.birthdate).asOnshiDate()
    : "20010327";
  const expirationLine = spec.validUpto
    ? `\n                <InsuredCardExpirationDate>${DateWrapper.fromSqlDate(spec.validUpto).asOnshiDate()}</InsuredCardExpirationDate>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<XmlMsg>
    <MessageHeader>
        <ProcessExecutionTime>20230221174835</ProcessExecutionTime>
        <CharacterCodeIdentifier>0</CharacterCodeIdentifier>
        <SegmentOfResult>1</SegmentOfResult>
        <QualificationConfirmationDate>20230221</QualificationConfirmationDate>
        <ReferenceClassification>1</ReferenceClassification>
        <ArbitraryFileIdentifier>ArnHCeDfNjMCFzg=</ArbitraryFileIdentifier>
        <MedicalInstitutionCode>1311111111</MedicalInstitutionCode>
    </MessageHeader>
    <MessageBody>
        <ResultList>
            <ResultOfQualificationConfirmation>
                <Address>東京都</Address>
                <SpecificHealthCheckupsInfoConsTime>20230221174835</SpecificHealthCheckupsInfoConsTime>
                <DiagnosisInfoConsFlg>0</DiagnosisInfoConsFlg>
                <SpecificHealthCheckupsInfoAvailableTime>20230222174835</SpecificHealthCheckupsInfoAvailableTime>
                <PersonalFamilyClassification>1</PersonalFamilyClassification>
                <Sex1>1</Sex1>
                <SpecificDiseasesCertificateRelatedConsFlg>0</SpecificDiseasesCertificateRelatedConsFlg>
                <Name>${spec.name ?? "診療　太郎"}</Name>
                <InsurerNumber>  123456</InsurerNumber>
                <InsuredCardSymbol>12-34</InsuredCardSymbol>
                <NameKana>${spec.nameKana ?? "ｼﾝﾘｮｳ ﾀﾛｳ"}</NameKana>
                <InsuredCardValidDate>${validFrom}</InsuredCardValidDate>${expirationLine}
                <LimitApplicationCertificateRelatedConsFlg>0</LimitApplicationCertificateRelatedConsFlg>
                <InsuredCardClassification>01</InsuredCardClassification>
                <InsuredBranchNumber>01</InsuredBranchNumber>
                <Birthdate>${birthdate}</Birthdate>
                <InsuredCertificateIssuanceDate>20191001</InsuredCertificateIssuanceDate>
                <InsuredIdentificationNumber>4260</InsuredIdentificationNumber>
                <PharmacistsInfoAvailableTime>20230222174835</PharmacistsInfoAvailableTime>
                <SpecificHealthCheckupsInfoConsFlg>1</SpecificHealthCheckupsInfoConsFlg>
                <PharmacistsInfoConsTime>20230221174835</PharmacistsInfoConsTime>
                <PharmacistsInfoConsFlg>1</PharmacistsInfoConsFlg>
                <InsurerName>東京都</InsurerName>
                <PostNumber>123-4567</PostNumber>
            </ResultOfQualificationConfirmation>
        </ResultList>
        <ProcessingResultStatus>1</ProcessingResultStatus>
        <QualificationValidity>1</QualificationValidity>
    </MessageBody>
</XmlMsg>`;
}

// interface XmlSpec {
//   NameKana?: string;
// }

// function getXml(spec: XmlSpec = {}): string {
//   return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
// <XmlMsg>
//     <MessageHeader>
//         <ProcessExecutionTime>20230221174835</ProcessExecutionTime>
//         <CharacterCodeIdentifier>0</CharacterCodeIdentifier>
//         <SegmentOfResult>1</SegmentOfResult>
//         <QualificationConfirmationDate>20230221</QualificationConfirmationDate>
//         <ReferenceClassification>1</ReferenceClassification>
//         <ArbitraryFileIdentifier>ArnHCeDfNjMCFzg=</ArbitraryFileIdentifier>
//         <MedicalInstitutionCode>1311111111</MedicalInstitutionCode>
//     </MessageHeader>
//     <MessageBody>
//         <ResultList>
//             <ResultOfQualificationConfirmation>
//                 <Address>東京都</Address>
//                 <SpecificHealthCheckupsInfoConsTime>20230221174835</SpecificHealthCheckupsInfoConsTime>
//                 <DiagnosisInfoConsFlg>0</DiagnosisInfoConsFlg>
//                 <SpecificHealthCheckupsInfoAvailableTime>20230222174835</SpecificHealthCheckupsInfoAvailableTime>
//                 <PersonalFamilyClassification>1</PersonalFamilyClassification>
//                 <Sex1>1</Sex1>
//                 <SpecificDiseasesCertificateRelatedConsFlg>0</SpecificDiseasesCertificateRelatedConsFlg>
//                 <Name>診療　太郎</Name>
//                 <InsurerNumber>  123456</InsurerNumber>
//                 <InsuredCardSymbol>12-34</InsuredCardSymbol>
//                 <NameKana>${spec.NameKana ?? "ｼﾝﾘｮｳ ﾀﾛｳ"}</NameKana>
//                 <InsuredCardValidDate>20191001</InsuredCardValidDate>
//                 <LimitApplicationCertificateRelatedConsFlg>0</LimitApplicationCertificateRelatedConsFlg>
//                 <InsuredCardClassification>01</InsuredCardClassification>
//                 <InsuredBranchNumber>01</InsuredBranchNumber>
//                 <Birthdate>20010327</Birthdate>
//                 <InsuredCertificateIssuanceDate>20191001</InsuredCertificateIssuanceDate>
//                 <InsuredIdentificationNumber>4260</InsuredIdentificationNumber>
//                 <PharmacistsInfoAvailableTime>20230222174835</PharmacistsInfoAvailableTime>
//                 <SpecificHealthCheckupsInfoConsFlg>1</SpecificHealthCheckupsInfoConsFlg>
//                 <PharmacistsInfoConsTime>20230221174835</PharmacistsInfoConsTime>
//                 <PharmacistsInfoConsFlg>1</PharmacistsInfoConsFlg>
//                 <InsurerName>東京都</InsurerName>
//                 <PostNumber>123-4567</PostNumber>
//             </ResultOfQualificationConfirmation>
//         </ResultList>
//         <ProcessingResultStatus>1</ProcessingResultStatus>
//         <QualificationValidity>1</QualificationValidity>
//     </MessageBody>
// </XmlMsg>`;
// }
