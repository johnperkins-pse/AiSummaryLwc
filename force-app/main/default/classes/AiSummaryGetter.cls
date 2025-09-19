// AiSummaryGetter.cls
public with sharing class AiSummaryGetter {

    public class JobStatusResult {
        @AuraEnabled public String status;
        @AuraEnabled public Integer errors;
        @AuraEnabled public String message;
        public JobStatusResult(String s, Integer e, String m) {
            status = s; errors = e; message = m;
        }
    }

    @AuraEnabled(cacheable=false)
    public static Id startCallout(String accName, String accId) {
        try {
            // Enqueue Queueable and return the AsyncApexJob Id
            return System.enqueueJob(new PerplexityCallout(accName, 2, accId));
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    @AuraEnabled(cacheable=false)
    public static JobStatusResult getJobStatus(Id jobId) {
        try {
            AsyncApexJob j = [
                SELECT Status, NumberOfErrors, ExtendedStatus
                FROM AsyncApexJob
                WHERE Id = :jobId
                LIMIT 1
            ];
            return new JobStatusResult(j.Status, j.NumberOfErrors, j.ExtendedStatus);
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }
}
