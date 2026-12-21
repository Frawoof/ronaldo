using Npgsql;
using Ronaldo.Api.Data;

namespace Ronaldo.Api.Tests;

public class PostgresUrlConverterTests
{
    [Fact]
    public void NeonUrlIsConvertedToNpgsqlFormat()
    {
        var neonUrl = "postgresql://neondb_owner:abc123@ep-small-lab-biwxqmzu-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

        var result = new NpgsqlConnectionStringBuilder(PostgresUrlConverter.ToNpgsqlConnectionString(neonUrl));

        Assert.Equal("ep-small-lab-biwxqmzu-pooler.ap-southeast-1.aws.neon.tech", result.Host);
        Assert.Equal(5432, result.Port);
        Assert.Equal("neondb", result.Database);
        Assert.Equal("neondb_owner", result.Username);
        Assert.Equal("abc123", result.Password);
        Assert.Equal(SslMode.Require, result.SslMode);
        Assert.Equal(ChannelBinding.Require, result.ChannelBinding);
    }


    [Fact]
    public void SpecialCharactersInPasswordAreDecoded()
    {
        var url = "postgres://user:p%40ss%3Aword@localhost:6543/mydb";

        var result = new NpgsqlConnectionStringBuilder(PostgresUrlConverter.ToNpgsqlConnectionString(url));

        Assert.Equal("p@ss:word", result.Password);
        Assert.Equal(6543, result.Port);
    }


    [Fact]
    public void NpgsqlFormatIsKeptAsIs()
    {
        var npgsqlFormat = "Host=localhost;Database=ronaldo;Username=postgres;Password=devpass";

        Assert.Equal(npgsqlFormat, PostgresUrlConverter.ToNpgsqlConnectionString(npgsqlFormat));
    }
}
