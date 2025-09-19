/* 

    Utility class that the LWC Js controller can use to start
    the Perplexity callout and poll for completion to trigger 
    the Toast event

*/

public without sharing class AiSummaryGetter {

    // custom Apex object to store results from Async Apex Job
    public class JobStatusResult {
        @AuraEnabled public String status;
        @AuraEnabled public Integer errors;
        @AuraEnabled public String message;
        public JobStatusResult(String s, Integer e, String m) {
            status = s; errors = e; message = m;
        }
    }

    // enqueues queueable to start callout process - see PerplexityCallouts repo
    @AuraEnabled(cacheable=false)
    public static Id startCallout(String accName, String accId) {
        try {
            // return the AsyncApexJob Id
            return System.enqueueJob(new PerplexityCallout(accName, 2, accId));
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // polling method for getting the status of the Async Apex Job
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
